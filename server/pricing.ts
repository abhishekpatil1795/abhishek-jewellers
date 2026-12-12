import { Decimal as D } from "decimal.js";
import {
  check,
  one,
  sql,
  settings,
  tx,
  env,
  Row,
  prod,
  apiOnly,
  hash,
} from "./db";
import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import { mail, session } from "./auth";
import type { Server } from "node:http";
export function calculate(p: Row, s: Row): Row {
  if (p.price > 0) return { total: p.price };
  if (!s.rate) return { total: null };
  const base = new D(p.net)
    .mul(s.rate)
    .mul(s.fine ? Number(p.purity) / 1000 : 1)
    .toDecimalPlaces(2);
  const making = new D(p.making)
    .mul(
      p.makingType === "percent"
        ? base.div(100)
        : p.makingType === "gram"
          ? p.net
          : 1,
    )
    .toDecimalPlaces(2);
  const sub = base
    .plus(making)
    .plus(p.other)
    .minus(p.discount || 0);
  if (sub.lte(0)) return { total: null };
  const tax = sub
    .mul(p.tax ?? s.tax)
    .div(100)
    .toDecimalPlaces(2);
  return {
    total: sub.plus(tax).toNumber(),
    ...(s.breakdown
      ? {
          base: +base,
          making: +making,
          other: p.other,
          discount: p.discount || 0,
          tax: +tax,
        }
      : {}),
  };
}
export async function products(s: Row, admin = false) {
  const rows = await sql(`select p.*,i.quantity,d.amount::float as discount,
array(select path from images where product=p.id order by position) images,
array(select size from variants where product=p.id order by size) sizes,
(select coalesce(sum(oi.quantity),0)::int from order_items oi join orders o on o.id=oi.oid where oi.product=p.id and o.status in ('Paid','Shipped','Delivered')) sales
from products p join inventory i on i.product=p.id left join discounts d on d.product=p.id where not archived order by p.created desc,p.name`);
  return rows
    .filter((r) => !(prod && r.details.sample))
    .map((r) => {
      const { details, ...base } = r,
        p = { ...details, ...base };
      const result = { ...p, ...calculate(p, s) };
      if (!admin)
        for (const key of [
          "price",
          "makingType",
          ...(s.breakdown ? [] : ["making", "tax", "discount", "other"]),
        ])
          delete result[key];
      return result;
    });
}
export async function notify(uid: string, body: string) {
  await sql("insert into notifications(uid,body) values($1,$2)", [uid, body]);
  const u = await one(
    "select email,prefs,phone from users join profiles on uid=id where id=$1",
    uid,
  );
  if (!u) return;
  if (u.prefs.email)
    mail(u.email, "Abhishek Jewellers", body).catch(() =>
      console.error("Email failed"),
    );
  if (
    u.prefs.wa &&
    env.WA_TOKEN &&
    env.WA_TEMPLATE &&
    env.WA_PHONE_ID &&
    env.WA_VERSION
  ) {
    fetch(
      "https://graph.facebook.com/" +
        env.WA_VERSION +
        "/" +
        env.WA_PHONE_ID +
        "/messages",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.WA_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: u.phone.slice(1),
          type: "template",
          template: {
            name: env.WA_TEMPLATE,
            language: { code: env.WA_LANGUAGE || "en" },
            components: [
              { type: "body", parameters: [{ type: "text", text: body }] },
            ],
          },
        }),
      },
    )
      .then((r) => {
        if (!r.ok) console.error("Template rejected");
      })
      .catch(() => console.error("WhatsApp failed"));
  }
}
const positive = z.number().positive().finite();
export const tick = z
  .object({
    stamp: z.iso.datetime({ offset: true }),
    price: positive,
    open: positive,
    high: positive,
    low: positive,
    previous: positive,
    contract: z.string().min(1).max(64),
    expiry: z.iso.date(),
    status: z.enum(["open", "closed"]),
    delayed: z.boolean(),
  })
  .refine(
    (x) =>
      Date.parse(x.stamp) <= Date.now() + 2000 &&
      x.price >= x.low &&
      x.price <= x.high &&
      x.expiry >=
        new Date(Date.parse(x.stamp) + 19800000).toISOString().slice(0, 10),
  );
let offline = true;
export function quality(d: Row, failed = offline) {
  return d.delayed
    ? "Delayed"
    : d.status === "closed"
      ? "Closed"
      : failed || Date.now() - Date.parse(d.stamp) > 60000
        ? "Stale"
        : "Live";
}
export async function market() {
  const r = await one("select data from market order by stamp desc limit 1");
  return r ? { ...r.data, quality: quality(r.data) } : null;
}
export async function ingest(raw: unknown) {
  const d = tick.parse(raw);
  await tx(async () => {
    const s = await settings(true);
    const last = await market();
    if (
      last &&
      (Date.parse(last.stamp) >= Date.parse(d.stamp) || last.expiry > d.expiry)
    )
      return;
    await sql("insert into market values($1,$2,$3)", [
      d.stamp,
      d.price,
      JSON.stringify(d),
    ]);
    if (quality(d, false) !== "Live") return;
    if (s.auto) {
      s.rate = new D(d.price)
        .div(1000)
        .plus(s.premium)
        .toDecimalPlaces(4)
        .toNumber();
      await sql("update settings set data=$1", [JSON.stringify(s)]);
      await sql("insert into retail(rate,data) values($1,$2)", [
        s.rate,
        JSON.stringify({ contract: d.contract, stamp: d.stamp }),
      ]);
    }
  });
  offline = false;
  if (quality(d) === "Live" && (await market())?.stamp === d.stamp) {
    for (const a of await sql(
      "update alerts set active=false where active and below>$1 returning uid",
      [d.price],
    ))
      await notify(
        a.uid,
        "MCX " + d.contract + " · ₹" + d.price + "/kg · " + d.stamp,
      );
  }
}
export function streaming(server: Server) {
  const hub = new WebSocketServer({ noServer: true, maxPayload: 256 });
  server.on("upgrade", async (req, socket, head) => {
    if (req.url !== "/api/feed") return;
    try {
      check(req.headers.origin === origin);
      if (apiOnly)
        check(
          hash(String(req.headers["x-aj-gateway"] || "")) ===
            env.GATEWAY_SHA256,
        );
      const u = await session({
        cookies: Object.fromEntries(
          (req.headers.cookie || "").split("; ").map((v) => v.split("=")),
        ),
        get: (key: string) => req.headers[key],
      } as any);
      check(u?.verified);
      hub.handleUpgrade(req, socket, head, (ws) => {
        ws.on("error", () => ws.terminate());
        const timer = setInterval(async () => {
          if (
            !(await one(
              "select id from sessions where id=$1 and expires>now()",
              [u.id],
            ).catch(() => null))
          )
            ws.close();
        }, 15000);
        ws.on("close", () => clearInterval(timer));
      });
    } catch {
      socket.destroy();
    }
  });
  async function broadcast() {
    const msg = JSON.stringify(await market());
    hub.clients.forEach((c) => {
      if (c.readyState === 1) c.send(msg);
    });
  }
  if (
    env.MCX_LICENSED !== "yes" ||
    !env.MCX_WS?.startsWith("wss://") ||
    !env.MCX_KEY
  )
    return;
  const headers = { Authorization: "Bearer " + env.MCX_KEY };
  let last = 0,
    delay = 1000;
  function connect() {
    const ws = new WebSocket(env.MCX_WS!, {
      headers,
      handshakeTimeout: 10000,
      maxPayload: 8192,
    });
    ws.on("message", async (buf) => {
      try {
        await ingest(JSON.parse(buf.toString()));
        last = Date.now();
        delay = 1000;
        await broadcast();
      } catch {
        console.error("Rejected feed event");
      }
    });
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      offline = true;
      void broadcast();
      setTimeout(connect, delay);
      delay = Math.min(delay * 2, 30000);
    });
  }
  connect();
  if (env.MCX_POLL?.startsWith("https://") && Number(env.MCX_POLL_SECONDS) >= 5)
    setInterval(
      async () => {
        if (Date.now() - last < 30000) return;
        try {
          const r = await fetch(env.MCX_POLL!, {
            headers,
            signal: AbortSignal.timeout(5000),
          });
          check(r.ok);
          await ingest(await r.json());
          await broadcast();
        } catch {
          offline = true;
        }
      },
      Number(env.MCX_POLL_SECONDS) * 1000,
    );
}
