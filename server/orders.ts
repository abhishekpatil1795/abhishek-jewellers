import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { one, sql, tx, check, env, Row, settings, prod } from "./db";
import { products, notify, market } from "./pricing";
import { fresh } from "./auth";
export const online = !!(
  env.RAZORPAY_KEY_ID &&
  env.RAZORPAY_SECRET &&
  env.RAZORPAY_WEBHOOK &&
  env.PAYMENTS_ENABLED === "yes"
);
export function valid(raw: string | Buffer, signature: string, secret: string) {
  const computed = createHmac("sha256", secret).update(raw).digest();
  const received = Buffer.from(signature || "", "hex");
  return (
    computed.length === received.length && timingSafeEqual(computed, received)
  );
}
async function razor(path: string, body?: Row) {
  check(online, "Payments disabled.");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_SECRET).toString(
          "base64",
        ),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  check(r.ok, "Payment provider unavailable. Contact the store.", 502);
  return r.json();
}
async function basket(uid: string, s: Row) {
  if (s.auto)
    check(
      (await market())?.quality === "Live",
      "Automatic pricing paused. Contact the store.",
    );
  const catalogue = await products(s);
  const bag = await sql(
    "select * from lists where uid=$1 and kind='bag' order by product,size",
    [uid],
  );
  check(bag.length, "Shopping bag is empty.");
  const items = bag.map((l) => {
    const p = catalogue.find((r) => r.id === l.product);
    check(
      p && p.total && p.sizes.includes(l.size) && p.quantity >= l.quantity,
      "Price or size unavailable. Review your bag.",
    );
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      total: p.total,
      size: l.size,
      quantity: l.quantity,
      unit: p.unit,
      net: p.net,
      tax: p.tax,
      purity: p.purity,
      sample: p.sample,
    };
  });
  return {
    items,
    total: +items.reduce((v, i) => v + i.quantity * i.total, 0).toFixed(2),
  };
}
export async function quote(uid: string) {
  const b = await basket(uid, await settings());
  return one(
    "insert into quotes(uid,items,total,expires) values($1,$2,$3,now()+interval '10 minutes') returning *",
    uid,
    JSON.stringify(b.items),
    b.total,
  );
}
export async function checkout(uid: string, b: Row) {
  const cod = b.method === "cod";
  const order = await tx(async () => {
    const s = await settings(true);
    check(
      s.mode && s.approved && (cod ? s.cod : online),
      "Checkout is unavailable.",
    );
    const q = await one(
      "select * from quotes where uid=$1 and id=$2 and expires>now() for update",
      uid,
      z.uuid().parse(b.quote),
    );
    check(q, "Quotation expired. Request a new price.");
    const current = await basket(uid, s);
    check(
      current.items.every((i) => !i.sample || (!prod && cod)),
      "Samples cannot be purchased.",
    );
    check(
      +q.total === current.total &&
        q.items.length === current.items.length &&
        current.items.every((v, i) =>
          Object.entries(v).every(([k, val]) => q.items[i][k] === val),
        ),
      "Price or bag changed. Request a new quotation.",
    );
    const a = await one(
      "select a.address,a.pin,p.name,p.phone from addresses a join profiles p using(uid) where a.id=$1 and uid=$2",
      z.uuid().parse(b.address),
      uid,
    );
    check(
      a && s.pins.split(/[,\s]+/).includes(a.pin),
      "This PIN code is not serviceable.",
    );
    const o = await one(
      "insert into orders(uid,quote,address,total,status) values($1,$2,$3,$4,$5) returning *",
      uid,
      q.id,
      JSON.stringify(a),
      q.total,
      cod ? "COD" : "Pending",
    );
    for (const i of current.items) {
      check(
        await one(
          "update inventory set quantity=quantity-$1 where product=$2 and quantity>=$1 returning product",
          i.quantity,
          i.id,
        ),
        "Insufficient stock.",
      );
      await sql(
        "insert into order_items(oid,product,quantity,snapshot) values($1,$2,$3,$4)",
        [o.id, i.id, i.quantity, JSON.stringify(i)],
      );
    }
    if (cod) {
      await sql("insert into invoices(oid) values($1)", [o.id]);
      await sql("delete from lists where uid=$1 and kind='bag'", [uid]);
    }
    return o;
  });
  if (cod) return order;
  let r: Row;
  try {
    r = await razor("orders", {
      amount: Math.round(order.total * 100),
      currency: "INR",
      receipt: order.id,
    });
  } catch (error) {
    // This checkout has not exposed a payment order to the browser. Release its reservation.
    await tx(async () => {
      if (
        await one(
          "update orders set status='Cancelled' where id=$1 and status='Pending' and provider is null returning id",
          order.id,
        )
      ) {
        for (const i of await sql("select * from order_items where oid=$1", [
          order.id,
        ]))
          await sql(
            "update inventory set quantity=quantity+$1 where product=$2",
            [i.quantity, i.product],
          );
      }
    });
    throw error;
  }
  await sql("update orders set provider=$1 where id=$2", [r.id, order.id]);
  return { ...order, provider: r.id, key: env.RAZORPAY_KEY_ID };
}
export async function settle(payment: Row) {
  check(
    payment?.status === "captured" &&
      payment.currency === "INR" &&
      payment.order_id,
  );
  await tx(async () => {
    const o = await one(
      "select * from orders where provider=$1 for update",
      payment.order_id,
    );
    check(o && Math.round(o.total * 100) === payment.amount);
    if (
      await one(
        "select oid from payments where oid=$1 and provider=$2",
        o.id,
        payment.id,
      )
    )
      return;
    check(o.status === "Pending", "Manual payment reconciliation required.");
    await sql("insert into payments values($1,$2,'Captured')", [
      o.id,
      payment.id,
    ]);
    await sql("update orders set status='Paid' where id=$1", [o.id]);
    await sql("insert into invoices(oid) values($1)", [o.id]);
    await sql(
      "delete from lists l using order_items i where l.uid=$1 and l.kind='bag' and l.product=i.product and l.size=i.snapshot->>'size' and l.quantity=i.quantity and i.oid=$2 and l.stamp<=$3",
      [o.uid, o.id, o.created],
    );
  });
}
export async function verify(uid: string, b: Row) {
  const o = await one(
    "select provider from orders where uid=$1 and id=$2",
    uid,
    z.uuid().parse(b.id),
  );
  const pid = z
    .string()
    .regex(/^pay_\w+$/)
    .parse(b.razorpay_payment_id);
  check(
    online &&
      o?.provider &&
      valid(o.provider + "|" + pid, b.razorpay_signature, env.RAZORPAY_SECRET!),
    "Payment signature invalid.",
  );
  const p = await razor("payments/" + pid);
  check(p.order_id === o.provider);
  await settle(p);
}
export async function webhook(raw: Buffer, sig: string) {
  check(
    online && valid(raw, sig, env.RAZORPAY_WEBHOOK!),
    "Invalid signature.",
    403,
  );
  const e = JSON.parse(raw.toString());
  if (e.event === "payment.captured") await settle(e.payload.payment.entity);
  if (e.event === "refund.processed") {
    const r = e.payload.refund.entity;
    await tx(async () => {
      const row = await one(
        "update payments set status='Refunded' where provider=$1 and refund=$2 returning oid",
        r.payment_id,
        r.id,
      );
      check(row, "Check refund reference.");
      await sql("update orders set status='Refunded' where id=$1", [row.oid]);
    });
  }
}
export async function manageOrder(u: Row, b: Row) {
  const id = z.uuid().parse(b.id);
  const o = await tx(async () => {
    const order = await one(
      "select o.*,p.provider payment from orders o left join payments p on p.oid=o.id where o.id=$1 for update of o",
      id,
    );
    const allowed: Row = {
      Pending: ["Cancelled"],
      COD: ["Shipped", "Cancelled"],
      Paid: ["Shipped", "Refund pending"],
      Shipped: ["Delivered"],
      "Cancellation requested": order?.payment
        ? ["Refund pending", "Shipped"]
        : ["Cancelled", "Shipped"],
    };
    check(
      order && allowed[order.status]?.includes(b.status),
      "Invalid order transition.",
    );
    if (b.status === "Refund pending") {
      check(u.role === "owner");
      fresh(u);
    }
    if (["Cancelled", "Refund pending"].includes(b.status)) {
      for (const item of await sql("select * from order_items where oid=$1", [
        id,
      ]))
        await sql(
          "update inventory set quantity=quantity+$1 where product=$2",
          [item.quantity, item.product],
        );
    }
    await sql("update orders set status=$1,tracking=$2 where id=$3", [
      b.status,
      z
        .string()
        .max(200)
        .parse(b.tracking || order.tracking),
      id,
    ]);
    await sql("insert into audit(uid,action,target) values($1,$2,$3)", [
      u.uid,
      b.status,
      id,
    ]);
    return order;
  });
  if (b.status === "Refund pending") {
    const r = await razor("payments/" + o.payment + "/refund", {
      amount: Math.round(o.total * 100),
      receipt: o.id,
    });
    await sql(
      "update payments set refund=$1,status='Refund pending' where oid=$2",
      [r.id, id],
    );
  }
  if (o.uid) await notify(o.uid, "Order " + id.slice(0, 8) + " · " + b.status);
  return { ok: true };
}
