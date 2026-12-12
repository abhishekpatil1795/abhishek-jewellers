import { z } from "zod";
import { parse } from "csv-parse/sync";
import { check, sql, one, env, tx, settings, Row, prod } from "./db";
import { market, products, notify } from "./pricing";
import { fresh } from "./auth";
import { manageOrder } from "./orders";
const id = z.uuid(),
  str = z.string().trim().max(3000),
  name = str.min(1).max(140);
const price = z.coerce.number().nonnegative().max(1e8),
  flag = z.boolean().default(false);
const media = z.string().regex(/^\/api\/(media\/[0-9a-f-]{36}|sample\/[0-3])$/);
const translations = { name_hi: str.optional(), name_mr: str.optional() };
const cat = z.object({ name, ...translations });
const item = cat
  .extend({
    id: id.optional(),
    sku: name,
    category: id,
    gross: price.positive(),
    net: price.positive(),
    purity: price.int().min(1).max(1000),
    quantity: price.int(),
    price: price.default(0),
    unit: z.enum(["single", "pair"]),
    style: z.enum(["Traditional", "Modern"]),
    weightClass: z.enum(["Light", "Heavy"]),
    making: price.default(0),
    makingType: z.enum(["fixed", "percent", "gram"]),
    tax: price.max(100).nullish(),
    discount: price.nullish().transform((v) => v ?? 0),
    other: price.default(0),
    description: str.optional(),
    description_hi: str.optional(),
    description_mr: str.optional(),
    care: str.optional(),
    delivery: str.optional(),
    guide: str.optional(),
    featured: flag,
    signature: flag,
    custom: flag,
    sample: flag,
    images: z.array(media).min(1).max(12),
    video: media.optional(),
    sizes: z.array(name).min(1).max(32),
  })
  .refine((p) => p.net <= p.gross);
async function save(body: Row) {
  const { id, sku, category, name, quantity, images, sizes, discount, ...d } =
    item.parse(body);
  if (prod) check(!d.sample && !images.some((i) => i.includes("sample")));
  for (const path of [...images, d.video])
    if (path?.startsWith("/api/media/"))
      check(
        await one(
          "select id from media where id=$1 and scope='store'",
          path.split("/").pop(),
        ),
        "Upload a store image first.",
      );
  let key = id;
  if (id)
    check(
      await one(
        "update products set sku=$2,category=$3,name=$4,details=$5 where id=$1 returning id",
        id,
        sku,
        category,
        name,
        JSON.stringify(d),
      ),
    );
  else
    key = (
      await one(
        "insert into products(sku,category,name,details) values($1,$2,$3,$4) returning id",
        sku,
        category,
        name,
        JSON.stringify(d),
      )
    ).id;
  await sql(
    "insert into inventory values($1,$2) on conflict(product) do update set quantity=excluded.quantity",
    [key, quantity],
  );
  await sql(
    "insert into discounts values($1,$2) on conflict(product) do update set amount=excluded.amount",
    [key, discount],
  );
  await sql("delete from images where product=$1", [key]);
  await sql("delete from variants where product=$1", [key]);
  for (const [i, path] of images.entries())
    await sql("insert into images values($1,$2,$3)", [key, path, i]);
  for (const size of new Set(sizes))
    await sql("insert into variants values($1,$2)", [key, size]);
  if (quantity)
    for (const a of await sql(
      "update alerts set active=false where product=$1 and active returning uid",
      [key],
    ))
      await notify(a.uid, name + " · Back in stock");
  return key;
}
export async function overview(u: Row) {
  check(u.role, "Admin only.", 403);
  const s = await settings();
  return {
    config: s,
    products: await products(s, true),
    orders: await sql(
      "select o.*,p.email,(select json_agg(snapshot) from order_items where oid=o.id) items from orders o left join users p on p.id=o.uid order by created desc",
    ),
    reviews: await sql("select * from reviews order by status"),
    requests: await sql(
      "select e.*,p.name,p.phone from enquiries e join profiles p using(uid) order by created desc",
    ),
    totals: await one(
      "select count(*) registered,count(phone) verified from profiles",
    ),
    visits: await sql("select * from visits order by day desc limit 30"),
    rates: await sql("select * from retail order by stamp desc limit 50"),
    ...(u.role === "owner"
      ? {
          customers: await sql(
            "select name,email,phone,created,exists(select 1 from subscribers where uid=id) subscribed from users join profiles on uid=id order by created desc",
          ),
          logs: await sql("select * from audit order by created desc limit 80"),
        }
      : {}),
  };
}
export async function manage(u: Row, action: string, b: Row) {
  check(u.role, "Admin only.", 403);
  if (!["review", "request", "order"].includes(action))
    check(u.role === "owner", "Owner only.", 403);
  if (
    ["settings", "archive", "categoryDelete", "bulk", "promo"].includes(action)
  )
    fresh(u);
  if (action === "order") return manageOrder(u, b);
  return tx(async () => {
    let target = b.id;
    if (action === "product") target = await save(b);
    else if (action === "archive")
      await sql("update products set archived=true where id=$1", [
        id.parse(b.id),
      ]);
    else if (action === "bulk") {
      const rows = parse(z.string().max(500000).parse(b.csv), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
      check(rows.length <= 200 && rows.length > 0);
      for (const row of rows as Row[])
        await save({
          ...row,
          images: row.images.split("|"),
          sizes: row.sizes.split("|"),
        });
      target = String(rows.length);
    } else if (action === "category") {
      const c = cat.parse(b);
      if (b.id)
        await sql(
          "update categories set name=$2,name_hi=$3,name_mr=$4 where id=$1",
          [id.parse(b.id), c.name, c.name_hi, c.name_mr],
        );
      else
        await sql(
          "insert into categories(name,name_hi,name_mr) values($1,$2,$3)",
          [c.name, c.name_hi, c.name_mr],
        );
    } else if (action === "categoryDelete")
      await sql("delete from categories where id=$1", [id.parse(b.id)]);
    else if (action === "banner")
      await sql("insert into banners(data) values($1)", [
        JSON.stringify(
          z
            .object({
              title: name,
              subtitle: str,
              image: media,
              title_hi: str.optional(),
              title_mr: str.optional(),
            })
            .parse(b),
        ),
      ]);
    else if (action === "removeBanner")
      await sql("delete from banners where id=$1", [id.parse(b.id)]);
    else if (action === "review")
      await sql("update reviews set status=$1 where id=$2", [
        z.enum(["approved", "rejected"]).parse(b.status),
        id.parse(b.id),
      ]);
    else if (action === "request")
      await sql("update enquiries set status=$1 where id=$2", [
        name.parse(b.status),
        id.parse(b.id),
      ]);
    else if (action === "promo") {
      for (const r of await sql("select uid from subscribers"))
        await notify(r.uid, name.parse(b.body));
    } else if (action === "settings") {
      const s = await settings(true);
      for (const k of [
        "phone",
        "whatsapp",
        "email",
        "owner",
        "address",
        "hours",
        "about",
        "about_hi",
        "about_mr",
        "privacy",
        "terms",
        "returns",
        "cancellation",
        "shipping",
        "disclaimer",
        "claims",
        "offer",
        "pins",
        "instagram",
        "facebook",
        "business",
        "festival",
        "ownerPhoto",
        "gallery",
        "taxId",
        "analytics",
      ])
        if (k in b) s[k] = str.parse(b[k]);
      for (const k of [
        "auto",
        "mode",
        "fine",
        "breakdown",
        "cod",
        "landing",
        "approved",
      ])
        if (k in b) s[k] = z.boolean().parse(b[k]);
      for (const k of ["rate", "tax", "premium"])
        if (k in b) s[k] = price.parse(b[k]);
      for (const k of ["instagram", "facebook", "business"])
        if (s[k]) check(/^https:\/\//.test(s[k]));
      for (const path of [s.ownerPhoto, ...(s.gallery || "").split(",")])
        if (path) media.parse(path);
      check(
        s.tax <= 100 &&
          /^\+?[\d ]{9,18}$/.test(s.phone) &&
          /^\d{9,15}$/.test(s.whatsapp) &&
          z.email().safeParse(s.email).success,
      );
      if (s.auto) {
        const m = await market();
        check(m?.quality === "Live", "A verified live feed is required.");
        s.rate = +(m.price / 1000 + s.premium).toFixed(4);
      }
      if (s.mode)
        check(
          s.approved &&
            s.privacy &&
            s.terms &&
            s.returns &&
            s.shipping &&
            s.cancellation &&
            s.address &&
            s.pins &&
            (s.cod ||
              (env.PAYMENTS_ENABLED === "yes" &&
                env.RAZORPAY_KEY_ID &&
                env.RAZORPAY_SECRET &&
                env.RAZORPAY_WEBHOOK)),
          "Configure address, policies, serviceable PINs and payments or COD, then confirm approval.",
        );
      await sql("update settings set data=$1", [JSON.stringify(s)]);
      await sql("insert into retail(rate,data) values($1,$2)", [
        s.rate,
        JSON.stringify({ manual: !s.auto }),
      ]);
    } else check(false);
    await sql("insert into audit(uid,action,target) values($1,$2,$3)", [
      u.uid,
      action,
      target || null,
    ]);
    return { ok: true };
  });
}
