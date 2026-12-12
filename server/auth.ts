import { randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { appendFileSync } from "node:fs";
import nodemailer from "nodemailer";
import { z } from "zod";
import type { Express, Request, Response } from "express";
import { sql, one, tx, hash, token, origin, env, check, prod, Row } from "./db";
const secure = origin.startsWith("https://");
const cookie = secure ? "__Host-aj" : "aj";
const options = { secure, httpOnly: true, sameSite: "lax" as const, path: "/" };
const language = z.enum(["en", "hi", "mr"]).default("en");
const email = z.string().trim().email().max(240).toLowerCase();
const pass = z.string().min(10).max(128);
const sid = (req: Request) => hash(req.cookies[cookie] || "");
const agent = (req: Request) => hash(req.get("user-agent") || "");
export async function limit(key: string, max: number, seconds: number) {
  const row = await one(
    "insert into limits values($1,1,now()+$2*interval '1 second') on conflict(id) do update set n=case when limits.expires<=now() then 1 else limits.n+1 end, expires=case when limits.expires<=now() then excluded.expires else limits.expires end returning n",
    hash(key),
    seconds,
  );
  check(row.n <= max, "Please wait before trying again.", 429);
}
function derive(password: string, salt = token()) {
  return new Promise<string>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, maxmem: 160 * 1024 * 1024 },
      (err, b) => (err ? reject(err) : resolve(salt + ":" + b.toString("hex"))),
    ),
  );
}
export async function session(req: Request) {
  return one(
    "select s.uid,s.verified,s.remember,s.challenge,s.id,p.name,p.phone,p.lang,p.prefs,u.email,r.role from sessions s join users u on s.uid=u.id join profiles p on s.uid=p.uid left join roles r on s.uid=r.uid where s.id=$1 and s.agent=$2 and expires>now()",
    sid(req),
    agent(req),
  );
}
async function start(
  req: Request,
  res: Response,
  uid: string,
  remember = false,
  verified = false,
) {
  const key = token(),
    life = verified ? (remember ? 30 * 86400 : 43200) : 900;
  await tx(async () => {
    await sql("delete from sessions where id=$1", [sid(req)]);
    await sql(
      "insert into sessions(id,uid,agent,remember,expires,verified) values($1,$2,$3,$4,now()+$5*interval '1 second',$6)",
      [
        hash(key),
        uid,
        agent(req),
        remember,
        life,
        verified ? new Date() : null,
      ],
    );
  });
  res.cookie(cookie, key, {
    ...options,
    ...(remember ? { maxAge: life * 1000 } : {}),
  });
}
// Only the standalone, loopback development database can issue visible test codes.
const credentials = [
  env.TWILIO_ACCOUNT_SID,
  env.TWILIO_AUTH_TOKEN,
  env.TWILIO_SERVICE_SID,
];
export const devSMS =
  !prod &&
  !env.DATABASE_URL &&
  !credentials.some(Boolean) &&
  ["localhost", "127.0.0.1"].includes(new URL(origin).hostname);
export const smsMode = devSMS
  ? "preview"
  : credentials.every(Boolean)
    ? "sms"
    : "unavailable";

export function mobileNumber(value: unknown) {
  let phone = typeof value === "string" ? value.replace(/[\s()-]/g, "") : "";
  if (/^0?\d{10}$/.test(phone)) phone = "+91" + phone.slice(-10);
  else if (/^91\d{10}$/.test(phone)) phone = "+" + phone;
  check(
    /^\+[1-9]\d{8,14}$/.test(phone) &&
      (!phone.startsWith("+91") || phone.length === 13),
    "Enter a 10-digit Indian mobile number or include your country code.",
  );
  return phone;
}
export async function mail(to: string, subject: string, text: string) {
  if (!prod && !env.SMTP_URL)
    return appendFileSync(".local/outbox.log", subject + " " + text + "\n");
  await nodemailer
    .createTransport(env.SMTP_URL!)
    .sendMail({ from: env.MAIL_FROM, to, subject, text });
}
async function twilio(phone: string, code?: string) {
  const url =
    "https://verify.twilio.com/v2/Services/" +
    env.TWILIO_SERVICE_SID +
    "/" +
    (code ? "VerificationCheck" : "Verifications");
  const result = await fetch(url, {
    method: "POST",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(
          env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
        ).toString("base64"),
    },
    body: new URLSearchParams(
      code ? { To: phone, Code: code } : { To: phone, Channel: "sms" },
    ),
    signal: AbortSignal.timeout(10000),
  });
  return (
    result.ok &&
    (await result.json()).status === (code ? "approved" : "pending")
  );
}
export function fresh(u: Row) {
  check(
    u.verified && Date.now() - Number(new Date(u.verified)) < 900000,
    "Please sign out and verify again for this action.",
    403,
  );
}
export function auth(app: Express) {
  app.post(["/api/login", "/api/signup", "/api/forgot"], async (req, res) => {
    await limit("login" + req.ip, 18, 600);
    const b = req.body,
      e = email.parse(b.email);
    await limit("identity" + e, 10, 600);
    const u = await one("select * from users where email=$1", e);
    if (req.path.endsWith("/forgot")) {
      await limit("forgot" + e, 3, 3600);
      if (u?.password) {
        const key = token();
        await sql(
          "insert into tokens values($1,$2,now()+interval '20 minutes')",
          [hash(key), u.id],
        );
        await mail(
          e,
          "Reset your Abhishek Jewellers password",
          origin + "/reset#" + key,
        );
      }
      return res.json({
        message: "If an email account exists, a reset link has been sent.",
      });
    }
    const signup = req.path.endsWith("/signup");
    const pw = await derive(
      (signup ? pass : z.string().max(128)).parse(b.password),
      signup ? undefined : u?.password?.split(":")[0],
    );
    let id = u?.id;
    if (signup) {
      check(!u, "This email is registered. Please sign in.");
      id = await tx(async () => {
        const row = await one(
          "insert into users(email,password) values($1,$2) returning id",
          e,
          pw,
        );
        await sql("insert into profiles(uid,lang) values($1,$2)", [
          row.id,
          language.parse(b.lang),
        ]);
        return row.id;
      });
    } else
      check(
        u?.password &&
          timingSafeEqual(Buffer.from(pw), Buffer.from(u.password)),
        "Incorrect email or password.",
        401,
      );
    await start(req, res, id, !!b.remember);
    res.json({ ok: true });
  });
  app.post("/api/reset", async (req, res) => {
    await limit("reset" + req.ip, 10, 600);
    const password = await derive(pass.parse(req.body.password));
    await tx(async () => {
      const r = await one(
        "delete from tokens where id=$1 and expires>now() returning uid",
        hash(String(req.body.token)),
      );
      check(r, "This link is invalid or expired.");
      await sql("update users set password=$1 where id=$2", [password, r.uid]);
      await sql("delete from tokens where uid=$1", [r.uid]);
      await sql("delete from sessions where uid=$1", [r.uid]);
    });
    res.json({ message: "Password updated. Please sign in." });
  });
  app.post("/api/logout", async (req, res) => {
    await sql("delete from sessions where id=$1", [sid(req)]);
    res.clearCookie(cookie, options);
    res.json({ ok: true });
  });
  app.post("/api/sms", async (req, res) => {
    const u = await session(req);
    check(u && !u.verified, "Sign in again.", 401);
    check(
      smsMode !== "unavailable",
      "SMS verification is not configured.",
      503,
    );
    const phone = mobileNumber(u.phone || req.body.phone || u.challenge?.phone);
    const name = z
      .string()
      .trim()
      .min(1)
      .max(80)
      .parse(req.body.name || u.challenge?.name);
    await limit("sms" + u.uid, 1, 30);
    await limit("phone" + phone, 5, 3600);
    await limit("network" + req.ip, 12, 3600);
    const previewCode = devSMS
      ? randomInt(100000, 1000000).toString()
      : undefined;
    if (!devSMS)
      check(
        await twilio(phone),
        "The SMS could not be sent. Check your number.",
      );
    await sql("update sessions set challenge=$1 where id=$2", [
      JSON.stringify({
        phone,
        name,
        lang: language.parse(req.body.lang),
        until: Date.now() + 300000,
        digest: previewCode ? hash(u.id + previewCode) : null,
      }),
      u.id,
    ]);
    res.json({ mask: "••••••" + phone.slice(-4), previewCode });
  });
  app.post("/api/otp", async (req, res) => {
    const u = await session(req);
    check(u && !u.verified, "Sign in again.", 401);
    const c = u.challenge;
    check(
      smsMode !== "unavailable",
      "SMS verification is not configured.",
      503,
    );
    check(
      c && c.until > Date.now() && !!c.digest === devSMS,
      "Code expired. Request a new one.",
    );
    await limit("otp" + u.uid + c.until, 5, 300);
    await limit("otp-total" + u.uid, 12, 900);
    const code = z
      .string()
      .regex(/^\d{6}$/)
      .parse(req.body.code);
    check(
      devSMS ? hash(u.id + code) === c.digest : await twilio(c.phone, code),
      "Incorrect or expired code.",
    );
    await tx(async () => {
      check(
        await one(
          "update profiles set phone=$1,name=$2,lang=$3 where uid=$4 and (phone is null or phone=$1) returning uid",
          c.phone,
          c.name,
          language.parse(req.body.lang || c.lang),
          u.uid,
        ),
        "Use the registered phone number.",
      );
      check(
        await one(
          "delete from sessions where id=$1 and challenge->>'until'=$2 returning id",
          u.id,
          String(c.until),
        ),
        "Sign in again.",
        401,
      );
      await start(req, res, u.uid, u.remember && !u.role, true);
      await sql(
        "insert into visits(day) values(current_date) on conflict(day) do update set n=visits.n+1",
      );
    });
    res.json({ ok: true });
  });
  app.post("/api/language", async (req, res) => {
    const u = await session(req);
    if (u?.verified)
      await sql("update profiles set lang=$1 where uid=$2", [
        language.parse(req.body.lang),
        u.uid,
      ]);
    res.json({ ok: true });
  });
  oauth(app);
}
function oauth(app: Express) {
  for (const provider of ["google", "apple"]) {
    const google = provider === "google",
      base = "/api/oauth/" + provider,
      redirect_uri = origin + base + "/callback";
    const client_id = env[provider.toUpperCase() + "_CLIENT_ID"] || "",
      client_secret = env[provider.toUpperCase() + "_CLIENT_SECRET"] || "";
    const issuer = google
      ? "https://accounts.google.com"
      : "https://appleid.apple.com";
    const keys = createRemoteJWKSet(
      new URL(
        google
          ? "https://www.googleapis.com/oauth2/v3/certs"
          : issuer + "/auth/keys",
      ),
    );
    app.get(base, (req, res) => {
      if (!client_secret || !client_id || (!google && !secure))
        return res.redirect("/login?authError");
      const state = token(),
        nonce = token();
      res.cookie("aj_" + provider, state + nonce, {
        ...options,
        sameSite: google ? "lax" : "none",
        maxAge: 600000,
      });
      const params = new URLSearchParams({
        client_id,
        redirect_uri,
        state,
        nonce,
        scope: google ? "openid email profile" : "email name",
        response_type: "code",
        response_mode: google ? "query" : "form_post",
      });
      res.redirect(
        issuer + (google ? "/o/oauth2/v2/auth?" : "/auth/authorize?") + params,
      );
    });
    app.all(base + "/callback", async (req, res) => {
      try {
        const { state, code } = google ? req.query : req.body,
          stored = req.cookies["aj_" + provider];
        check(
          stored && state === stored.slice(0, 64) && typeof code === "string",
        );
        res.clearCookie("aj_" + provider, options);
        const result = await fetch(
          google
            ? "https://oauth2.googleapis.com/token"
            : issuer + "/auth/token",
          {
            method: "POST",
            body: new URLSearchParams({
              code,
              client_id,
              client_secret,
              redirect_uri,
              grant_type: "authorization_code",
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        check(result.ok);
        const { payload: p } = await jwtVerify(
          (await result.json()).id_token,
          keys,
          { issuer, audience: client_id, algorithms: ["RS256"] },
        );
        check(
          p.sub &&
            p.nonce === stored.slice(64) &&
            String(p.email_verified) === "true",
        );
        const id = await tx(async () => {
          const key = provider + ":" + p.sub;
          const old = await one("select id from users where identity=$1", key);
          if (old) return old.id;
          const row = await one(
            "insert into users(email,identity) values($1,$2) returning id",
            email.parse(p.email),
            key,
          );
          await sql("insert into profiles(uid,name) values($1,$2)", [
            row.id,
            String(p.name || "").slice(0, 80),
          ]);
          return row.id;
        });
        await start(req, res, id);
        res.redirect("/login");
      } catch {
        res.redirect("/login?authError");
      }
    });
  }
}
