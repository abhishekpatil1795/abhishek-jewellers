import express from "express";
import { z } from "zod";
import sharp from "sharp";
import QRCode from "qrcode";
import { sql, one, settings, Row, check, origin, prod } from "./db";
import { products, market } from "./pricing";
import { session, limit, fresh, smsMode } from "./auth";
import { manage, overview } from "./manage";
import { quote, checkout, verify, online } from "./orders";
const key = z.uuid(),
  text = z.string().trim().min(1).max(2000);
export const router = express.Router();
router.get("/state", async (req, res) => {
  const s = await settings();
  const u = await session(req);
  const {
    owner,
    phone,
    email,
    whatsapp,
    privacy,
    terms,
    shipping,
    cancellation,
    returns,
    disclaimer,
    address,
    hours,
    landing,
    business,
    instagram,
    facebook,
  } = s;
  const state: Row = {
    smsMode,
    settings: {
      owner,
      phone,
      email,
      whatsapp,
      privacy,
      terms,
      shipping,
      cancellation,
      returns,
      disclaimer,
      address,
      hours,
      landing,
      business,
      instagram,
      facebook,
    },
    verified: !!u?.verified,
  };
  if (u) state.user = { name: u.name, phone: u.phone, lang: u.lang };
  if (!u?.verified) return res.json(state);
  const own = (query: string) => sql(query, [u.uid]);
  const {
    auto,
    rate,
    breakdown,
    mode,
    cod,
    about,
    about_hi,
    about_mr,
    claims,
    offer,
    festival,
    ownerPhoto,
    gallery,
    taxId,
    analytics,
  } = s;
  Object.assign(state.settings, {
    auto,
    rate,
    breakdown,
    mode,
    cod,
    about,
    about_hi,
    about_mr,
    claims,
    offer,
    festival,
    ownerPhoto,
    gallery,
    taxId,
    analytics,
    online,
  });
  Object.assign(state.user, { email: u.email, role: u.role, prefs: u.prefs });
  res.json({
    ...state,
    products: await products(s),
    categories: await sql("select * from categories order by name"),
    banners: await sql("select * from banners"),
    market: await market(),
    reviews: await sql(
      "select r.product,r.rating,r.body,r.photo,split_part(p.name,' ',1) name from reviews r join profiles p using(uid) where status='approved'",
    ),
    lists: await own("select * from lists where uid=$1 order by stamp desc"),
    alerts: await own("select * from alerts where uid=$1 and active"),
    requests: await own(
      "select * from enquiries where uid=$1 order by created desc",
    ),
    addresses: await own("select * from addresses where uid=$1"),
    subscribed: !!(await one(
      "select uid from subscribers where uid=$1",
      u.uid,
    )),
    quotes: await own(
      "select * from quotes where uid=$1 order by expires desc limit 50",
    ),
    notifications: await own(
      "select * from notifications where uid=$1 order by created desc limit 50",
    ),
    orders: await own(
      "select o.*,i.number,i.issued,(select json_agg(snapshot) from order_items where oid=o.id) items from orders o left join invoices i on i.oid=o.id where uid=$1 order by created desc",
    ),
  });
});
router.use(async (req, res, next) => {
  const u = await session(req);
  check(u?.verified, "Sign in again.", 401);
  res.locals.u = u;
  next();
});
router.get("/admin", async (req, res) =>
  res.json(await overview(res.locals.u)),
);
router.post("/admin/:action", async (req, res) =>
  res.json(await manage(res.locals.u, req.params.action, req.body)),
);
router.get("/market", async (req, res) => res.json(await market()));
router.get("/history/:days", async (req, res) => {
  const n = z.coerce.number().int().min(1).max(1830).parse(req.params.days);
  res.json(
    await sql(
      `select min(stamp) stamp,(array_agg(price::float order by stamp desc))[1] price from market where stamp>=now()-interval '1 day' * $1 group by floor(extract(epoch from stamp)/$2) order by 1`,
      [n, n * 180],
    ),
  );
});
router.get("/qr/:id", async (req, res) => {
  check(
    await one(
      "select id from products where id=$1 and not archived",
      key.parse(req.params.id),
    ),
  );
  res
    .type("png")
    .send(await QRCode.toBuffer(origin + "/product/" + req.params.id));
});
router.get("/sample/:i", (req, res) => {
  check(!prod && /^[0-3]$/.test(req.params.i), "Unavailable.", 404);
  res.sendFile(req.params.i + ".webp", { root: "samples" });
});
router.post(
  "/upload",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp", "video/mp4"],
    limit: "16mb",
  }),
  async (req, res) => {
    const u = res.locals.u,
      store = req.query.scope === "store";
    await limit("upload" + u.uid, store ? 200 : 12, 3600);
    check(Buffer.isBuffer(req.body) && (!store || u.role === "owner"));
    const video = req.is("video/mp4");
    if (video) check(store && req.body.toString("ascii", 4, 8) === "ftyp");
    const blob = video
      ? req.body
      : await sharp(req.body, { limitInputPixels: 24000000 })
          .rotate()
          .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 87 })
          .toBuffer();
    const r = await one(
      "insert into media(uid,type,content,scope) values($1,$2,$3,$4) returning id",
      store ? null : u.uid,
      video ? "video/mp4" : "image/webp",
      blob,
      store ? "store" : "private",
    );
    res.json({ path: "/api/media/" + r.id });
  },
);
router.get("/media/:id", async (req, res) => {
  const u = res.locals.u,
    id = key.parse(req.params.id);
  const r = await one(
    "select type,content from media where id=$1 and (uid=$2 or scope='store' or $3 or exists(select 1 from reviews where photo=$4 and status='approved'))",
    id,
    u.uid,
    !!u.role,
    "/api/media/" + id,
  );
  check(r, "Unavailable.", 404);
  res.type(r.type).send(Buffer.from(r.content));
});
router.post("/:action", async (req, res) => {
  const u = res.locals.u,
    uid = u.uid,
    b = req.body,
    action = req.params.action;
  await limit("actions" + uid, 160, 60);
  const remove = !!b.remove;
  switch (action) {
    case "profile":
      await sql("update profiles set name=$1,prefs=$2 where uid=$3", [
        text.max(80).parse(b.name),
        JSON.stringify(
          z
            .object({
              email: z.boolean(),
              wa: z.boolean(),
              analytics: z.boolean(),
            })
            .parse(b.prefs),
        ),
        uid,
      ]);
      break;
    case "delete":
      fresh(u);
      check(!u.role, "Remove admin privileges first.");
      check(
        !(await one(
          "select id from orders where uid=$1 and status not in ('Delivered','Cancelled','Refunded')",
          uid,
        )),
        "Please resolve open orders first.",
      );
      await sql("delete from users where id=$1", [uid]);
      break;
    case "newsletter":
      await sql(
        remove
          ? "delete from subscribers where uid=$1"
          : "insert into subscribers values($1) on conflict do nothing",
        [uid],
      );
      break;
    case "list": {
      const kind = z.enum(["bag", "seen", "wish"]).parse(b.kind),
        size = kind === "bag" ? text.parse(b.size) : "",
        pid = key.parse(b.product);
      if (remove)
        await sql(
          "delete from lists where uid=$1 and product=$2 and kind=$3 and size=$4",
          [uid, pid, kind, size],
        );
      else {
        const p = await one(
          "select quantity from inventory join products on id=product where id=$1 and not archived",
          pid,
        );
        const count = z.coerce
          .number()
          .int()
          .min(1)
          .max(50)
          .parse(b.quantity || 1);
        check(
          p &&
            (kind !== "bag" ||
              (p.quantity >= count &&
                (await one(
                  "select size from variants where product=$1 and size=$2",
                  pid,
                  size,
                )))),
          "Size or quantity unavailable.",
        );
        await sql(
          "insert into lists(uid,product,kind,size,quantity) values($1,$2,$3,$4,$5) on conflict(uid,product,kind,size) do update set quantity=excluded.quantity,stamp=now()",
          [uid, pid, kind, size, count],
        );
      }
      break;
    }
    case "address":
      if (remove)
        await sql("delete from addresses where uid=$1 and id=$2", [
          uid,
          key.parse(b.id),
        ]);
      else
        await sql("insert into addresses(uid,address,pin) values($1,$2,$3)", [
          uid,
          text.min(8).parse(b.address),
          z
            .string()
            .regex(/^[1-9]\d{5}$/)
            .parse(b.pin),
        ]);
      break;
    case "alert":
      if (remove)
        await sql("delete from alerts where uid=$1 and id=$2", [
          uid,
          key.parse(b.id),
        ]);
      else
        await sql("insert into alerts(uid,product,below) values($1,$2,$3)", [
          uid,
          b.product ? key.parse(b.product) : null,
          b.product ? null : z.coerce.number().positive().parse(b.below),
        ]);
      break;
    case "review":
    case "enquiry": {
      const photo = b.photo ? text.parse(b.photo) : null;
      if (photo)
        check(
          (await one(
            "select id from media where uid=$1 and id=$2",
            uid,
            key.parse(photo.replace(/^\/api\/media\//, "")),
          )) && photo.startsWith("/api/media/"),
        );
      if (action === "review")
        await sql(
          "insert into reviews(uid,product,rating,body,photo) values($1,$2,$3,$4,$5)",
          [
            uid,
            key.parse(b.product),
            z.coerce.number().int().min(1).max(5).parse(b.rating),
            text.parse(b.body),
            photo,
          ],
        );
      else {
        const details = z
          .object({
            kind: z.enum(["Custom", "Appointment", "Support"]),
            type: text.optional(),
            weight: z.string().max(30).optional(),
            budget: z.string().max(50).optional(),
            size: z.string().max(60).optional(),
            date: z.string().max(40).optional(),
            body: text,
          })
          .parse(b);
        await sql("insert into enquiries(uid,kind,data) values($1,$2,$3)", [
          uid,
          details.kind,
          JSON.stringify({ ...details, photo }),
        ]);
      }
      break;
    }
    case "quote":
      return res.json(await quote(uid));
    case "checkout":
      return res.json(await checkout(uid, b));
    case "verify":
      await verify(uid, b);
      break;
    case "cancel":
      check(
        await one(
          "update orders set status='Cancellation requested' where uid=$1 and id=$2 and status in ('Paid','COD') returning id",
          uid,
          key.parse(b.id),
        ),
        "Contact the store to discuss cancellation.",
      );
      break;
    default:
      check(false, "Unknown action.", 404);
  }
  res.json({ ok: true });
});
