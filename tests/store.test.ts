import { test, before, after } from "node:test";
import { randomUUID, createHmac } from "node:crypto";
import assert from "node:assert/strict";
Object.assign(process.env, { NODE_ENV: "test" });
process.env.AJ_UNIT_TEST = "yes";
const { sql, one, close, init, settings } = await import("../server/db");
const { manage, overview } = await import("../server/manage");
const { quote, checkout, valid, settle } = await import("../server/orders");
const { products, calculate, quality, market, ingest } =
  await import("../server/pricing");
const { limit, mobileNumber } = await import("../server/auth");
const owner = { uid: randomUUID(), role: "owner", verified: new Date() };
before(async () => {
  await init();
  await init();
  await sql(
    "insert into users(id,email,password) values($1,'owner@example.test','test')",
    [owner.uid],
  );
  await sql("insert into profiles(uid,name) values($1,'test')", [owner.uid]);
});
after(close);
test("OTP accepts Indian mobile numbers with or without +91 and preserves other country codes", () => {
  for (const n of [
    "9876543210",
    "09876543210",
    "91 98765 43210",
    "+91-98765-43210",
  ])
    assert.equal(mobileNumber(n), "+919876543210");
  assert.equal(mobileNumber("+44 7700 900000"), "+447700900000");
  for (const n of [undefined, "+91", "+919876543", "123", "bad number"]) {
    assert.throws(() => mobileNumber(n), /10-digit/);
  }
});
test("purity applied once, all making methods, tax and overrides", () => {
  const s = { fine: true, rate: 100, tax: 3, breakdown: true };
  const p = {
    net: 10,
    purity: 925,
    making: 10,
    makingType: "percent",
    discount: 5,
    other: 2,
  };
  assert.deepEqual(calculate(p, s), {
    base: 925,
    making: 92.5,
    discount: 5,
    other: 2,
    tax: 30.44,
    total: 1044.94,
  });
  assert.equal(calculate({ ...p, makingType: "gram" }, s).making, 100);
  assert.equal(calculate({ ...p, makingType: "fixed" }, s).making, 10);
  assert.equal(calculate(p, { ...s, fine: false }).base, 1000);
  assert.deepEqual(calculate({ ...p, price: 99 }, s), { total: 99 });
  assert.equal(calculate(p, { ...s, rate: 0 }).total, null);
});
test("role checks and persistent attempt limits", async () => {
  await assert.rejects(overview({}), /Admin only/);
  await assert.rejects(
    manage({ ...owner, role: "staff" }, "settings", { mode: true }),
    /Owner only/,
  );
  await assert.rejects(
    manage({ ...owner, verified: new Date(0) }, "settings", {}),
    /verify again/,
  );
  await limit("example", 1, 30);
  await assert.rejects(limit("example", 1, 30), /wait/);
  assert.equal((await overview(owner)).products.length, 4);
});
test("category and product management, new quotation after price change, reservation and COD cancellation", async () => {
  await manage(owner, "category", { name: "Test" });
  const c = await one("select id from categories where name='Test'");
  const details = {
    name: "Test item",
    sku: "T",
    category: c.id,
    unit: "pair",
    style: "Modern",
    weightClass: "Light",
    purity: 900,
    gross: 10,
    net: 9,
    quantity: 1,
    sizes: ["S"],
    images: ["/api/sample/1"],
    makingType: "fixed",
  };
  await manage(owner, "product", details);
  const item = (await products(await settings())).find((p) => p.sku === "T")!;
  assert.equal(item.total, null);
  const uid = owner.uid;
  await sql(
    "insert into lists(uid,product,kind,size,quantity) values($1,$2,'bag','S',1)",
    [uid, item.id],
  );
  const a = await one(
    "insert into addresses(uid,address,pin) values($1,'Test only','110000') returning id",
    uid,
  );
  await assert.rejects(checkout(uid, {}), /unavailable/);
  await manage(owner, "settings", {
    rate: 100,
    mode: true,
    approved: true,
    cod: true,
    privacy: "test",
    terms: "test",
    shipping: "test",
    cancellation: "test",
    returns: "test",
    address: "test",
    pins: "110000",
  });
  const q = await quote(uid);
  const b = { address: a.id, method: "cod", quote: q.id };
  await manage(owner, "settings", { rate: 110 });
  await assert.rejects(checkout(uid, b), /changed/);
  const next = await quote(uid);
  await sql("update quotes set expires=now()-interval '1 minute' where id=$1", [
    next.id,
  ]);
  await assert.rejects(checkout(uid, { ...b, quote: next.id }), /expired/);
  const order = await checkout(uid, { ...b, quote: (await quote(uid)).id });
  assert.equal(+order.total, 891);
  assert.equal(
    (await one("select quantity from inventory where product=$1", item.id))
      .quantity,
    0,
  );
  await manage(owner, "order", { id: order.id, status: "Cancelled" });
  await assert.rejects(
    manage(owner, "order", { id: order.id, status: "Cancelled" }),
  );
  assert.equal(
    (await one("select quantity from inventory where product=$1", item.id))
      .quantity,
    1,
  );
  await manage(owner, "archive", { id: item.id });
  assert.equal((await products(await settings())).length, 4);
});
test("payment authentication, amount and duplicate processing", async () => {
  const secret = randomUUID(),
    msg = "order|payment";
  const h = createHmac("sha256", secret).update(msg).digest("hex");
  assert(valid(msg, h, secret));
  assert(!valid("changed", h, secret));
  const o = await one(
    "insert into orders(uid,address,total,status,provider) values($1,'{}',10,'Pending','ord') returning id",
    owner.uid,
  );
  const p = {
    id: "pay",
    order_id: "ord",
    amount: 1000,
    status: "captured",
    currency: "INR",
  };
  await assert.rejects(settle({ ...p, amount: 1 }));
  await settle(p);
  await settle(p);
  assert.equal(
    (await one("select count(*)::int n from invoices where oid=$1", o.id)).n,
    1,
  );
});
test("isolated feed fixtures, delayed and stale status, rollover and opt-in alert", async () => {
  assert.equal(await market(), null);
  const d = {
    price: 100,
    open: 99,
    high: 110,
    low: 95,
    previous: 97,
    expiry: "2099-01-01",
    contract: "TEST",
    status: "open",
    delayed: false,
    stamp: new Date(Date.now() - 1000).toISOString(),
  };
  assert.equal(quality({ ...d, delayed: true }, false), "Delayed");
  assert.equal(quality({ ...d, stamp: "2000-01-01" }, false), "Stale");
  await sql("insert into alerts(uid,below) values($1,110)", [owner.uid]);
  await ingest(d);
  assert.equal((await market())?.quality, "Live");
  assert.equal((await one("select active from alerts")).active, false);
  await ingest({
    ...d,
    stamp: new Date().toISOString(),
    contract: "NEXT",
    expiry: "2099-02-01",
  });
  assert.equal((await market())?.contract, "NEXT");
  await assert.rejects(ingest({ ...d, price: -1 }));
});
