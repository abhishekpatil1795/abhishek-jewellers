import { mkdirSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
if (envTest()) process.env.TEST_DB = "memory";
function envTest() {
  return process.env.AJ_UNIT_TEST === "yes" && process.env.NODE_ENV === "test";
}
if (!envTest() && existsSync(".env")) process.loadEnvFile();
export const env = process.env,
  prod = process.argv.includes("--production") || env.NODE_ENV === "production";
export const port = Number(env.PORT || 3000),
  origin = env.APP_URL || "http://localhost:" + port;
export const apiOnly = prod && process.argv.includes("--api-only");
export const hasDatabase = !apiOnly || !!env.DATABASE_URL;
export const loginReady =
  !apiOnly ||
  !!(
    env.DATABASE_URL &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_SERVICE_SID &&
    env.SMTP_URL &&
    env.MAIL_FROM
  );
if (
  apiOnly &&
  (!/^https:\/\//.test(origin) ||
    !/^[a-f0-9]{64}$/.test(env.GATEWAY_SHA256 || ""))
)
  throw Error("Configure the HTTPS origin and gateway digest.");
if (
  prod &&
  !apiOnly &&
  (!env.DATABASE_URL ||
    !origin.startsWith("https://") ||
    !env.TWILIO_SERVICE_SID ||
    !env.TWILIO_ACCOUNT_SID ||
    !env.TWILIO_AUTH_TOKEN ||
    !env.SMTP_URL ||
    !env.MAIL_FROM)
)
  throw Error(
    "Supply PostgreSQL, HTTPS APP_URL, SMTP and Twilio settings before starting production.",
  );
if (!prod) mkdirSync(".local", { recursive: true });
export type Row = Record<string, any>;
const pool =
  !envTest() && env.DATABASE_URL
    ? new pg.Pool({
        connectionString: env.DATABASE_URL,
        max: apiOnly ? 4 : 10,
        connectionTimeoutMillis: 10000,
        onConnect: async (client) => {
          if (env.AJ_SCHEMA === "aj")
            await client.query("SET search_path = aj");
        },
      })
    : null;
const embedded =
  pool || !hasDatabase
    ? null
    : new PGlite(env.TEST_DB === "memory" ? "memory://" : ".local/db");
const current = new AsyncLocalStorage<any>();
export async function sql(s: string, args: any[] = []): Promise<Row[]> {
  return (await (current.getStore() || pool || embedded).query(s, args)).rows;
}
export async function one(s: string, ...args: any[]) {
  return (await sql(s, args))[0];
}
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  if (current.getStore()) return fn();
  if (embedded) return embedded.transaction((tr) => current.run(tr, fn));
  const client = await pool!.connect();
  try {
    await client.query("BEGIN");
    const result = await current.run(client, fn);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export async function close() {
  if (pool) await pool.end();
  else await embedded!.close();
}
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(
  condition: any,
  msg = "Check your details.",
  status = 400,
): asserts condition {
  if (!condition) throw new Problem(msg, status);
}
export async function settings(lock = false) {
  return (
    await one(
      "select data from settings where id=1" + (lock ? " for update" : ""),
    )
  ).data as Row;
}
export async function init() {
  if (!hasDatabase) return;
  await sql("CREATE TABLE IF NOT EXISTS migrations(name text primary key)");
  for (const file of readdirSync("migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await tx(async () => {
      if (await one("select name from migrations where name=$1", file)) return;
      await current
        .getStore()
        [embedded ? "exec" : "query"](
          readFileSync("migrations/" + file, "utf8"),
        );
      await sql("insert into migrations values($1)", [file]);
    });
  await tx(async () => {
    if (await one("select id from settings")) return;
    const about =
      "Welcome to Abhishek Jewellers, where the timeless beauty of silver meets the richness of Indian tradition.\n\nOur collection brings together elegant Payal, Gola Payal, Adjustable Payal, Kada and beautifully designed silver ornaments for every generation and occasion.\n\nWe believe that jewellery is more than an accessory. It is a reflection of culture, emotion, celebration and individuality.\n\nAt Abhishek Jewellers, our aim is to make every step, every celebration and every special moment shine with the elegance of silver.";
    await sql("insert into settings(data) values($1)", [
      JSON.stringify({
        about,
        phone: "+91 9921416666",
        whatsapp: "919921416666",
        email: "abhishekjewelers1@gmail.com",
        owner: "Anil Patil",
        mode: false,
        auto: false,
        rate: 0,
        premium: 0,
        tax: 0,
        fine: true,
        breakdown: true,
      }),
    ]);
    const cats = [
      "Payal|पायल|पैंजण",
      "Gola Payal|गोला पायल|गोला पैंजण",
      "Adjustable Payal|एडजस्टेबल पायल|समायोज्य पैंजण",
      "Silver Kada|चाँदी का कड़ा|चांदीचे कडे",
      "Bridal Collection|दुल्हन संग्रह|वधू संग्रह",
      "Kids Collection|बच्चों का संग्रह|बाल संग्रह",
      "Traditional Collection|पारंपरिक संग्रह|पारंपरिक संग्रह",
      "Custom Designs|विशेष डिज़ाइन|खास नक्षी",
      "Designer Payal|डिज़ाइनर पायल|डिझायनर पैंजण",
      "Lightweight Payal|हल्की पायल|हलके पैंजण",
      "Heavy Silver Payal|भारी पायल|जड पैंजण",
      "Dhanteras|धनतेरस|धनत्रयोदशी",
      "Diwali|दीवाली|दिवाळी",
      "Akshaya Tritiya|अक्षय तृतीया|अक्षय तृतीया",
      "Wedding|विवाह|लग्न",
    ];
    for (const [i, text] of cats.entries()) {
      const [name, h, m] = text.split("|");
      const cat = await one(
        "insert into categories(name,name_hi,name_mr) values($1,$2,$3) returning id",
        name,
        h,
        m,
      );
      if (prod || i < 1 || i > 4) continue;
      const index = [0, 0, 3, 1, 2][i],
        weight = [0, 64, 12, 48, 125][i],
        price = [0, 9800, 2350, 7600, 18500][i];
      const d = {
        sample: true,
        name_hi: h,
        name_mr: m,
        gross: weight,
        net: weight,
        purity: 925,
        unit: i === 2 || i === 3 ? "single" : "pair",
        price,
        style: i % 2 ? "Traditional" : "Modern",
        weightClass: weight > 50 ? "Heavy" : "Light",
        featured: true,
        signature: i === 4,
        custom: true,
        making: 0,
        makingType: "fixed",
        other: 0,
      };
      const p = await one(
        "insert into products(sku,category,name,details) values($1,$2,$3,$4) returning id",
        "SAMPLE-00" + i,
        cat.id,
        [
          "",
          "Tara Gola Payal",
          "Mogra Adjustable Payal",
          "Valli Silver Kada",
          "Noor Bridal Payal",
        ][i],
        JSON.stringify(d),
      );
      await sql("insert into inventory values($1,4)", [p.id]);
      await sql("insert into images values($1,$2,0)", [
        p.id,
        "/api/sample/" + index,
      ]);
      await sql("insert into variants values($1,$2)", [
        p.id,
        i === 3 ? "2.6 in" : "10 in",
      ]);
    }
  });
}
