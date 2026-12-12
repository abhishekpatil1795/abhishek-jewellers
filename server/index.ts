import express from "express";
import { createServer } from "node:http";
import cookies from "cookie-parser";
import helmet from "helmet";
import { ZodError } from "zod";
import {
  init,
  origin,
  prod,
  port,
  env,
  Problem,
  check,
  sql,
  apiOnly,
  hasDatabase,
  loginReady,
  hash,
  settings,
} from "./db";
import { auth, limit } from "./auth";
import { streaming } from "./pricing";
import { router } from "./api";
import { webhook } from "./orders";
if (prod) Object.assign(process.env, { NODE_ENV: "production" });
const web = apiOnly
  ? null
  : (await import("next")).default({
      dev: !prod,
      webpack: true,
      hostname: "localhost",
      port,
    });
await init();
await web?.prepare();
const app = express(),
  server = createServer(app);
if (env.TRUST_PROXY_HOPS) app.set("trust proxy", Number(env.TRUST_PROXY_HOPS));
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    strictTransportSecurity: prod ? undefined : false,
    contentSecurityPolicy: prod
      ? {
          directives: {
            "script-src": [
              "'self'",
              "'unsafe-inline'",
              "https://checkout.razorpay.com",
              "https://www.googletagmanager.com",
            ],
            "connect-src": [
              "'self'",
              origin.replace("https:", "wss:"),
              "https://*.razorpay.com",
              "https://*.google-analytics.com",
            ],
            "frame-src": ["https://*.razorpay.com", "https://www.google.com"],
            "img-src": ["'self'", "data:", "blob:", "https://*.razorpay.com"],
            "frame-ancestors": ["'none'"],
            "object-src": ["'none'"],
          },
        }
      : false,
  }),
);
app.use(cookies());
if (apiOnly) {
  app.get("/healthz", (_req, res) => res.json({ ok: true }));
  app.use(async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (hash(req.get("x-aj-gateway") || "") !== env.GATEWAY_SHA256)
      return res.sendStatus(403);
    req.headers["x-forwarded-for"] = req.get("x-aj-client") || "unknown";
    if (loginReady) return next();
    if (req.method === "GET" && req.path === "/api/state") {
      const s = hasDatabase
        ? await settings()
        : {
            owner: "Anil Patil",
            phone: "+91 9921416666",
            whatsapp: "919921416666",
            email: "abhishekjewelers1@gmail.com",
          };
      const { owner, phone, whatsapp, email, address, hours, terms, privacy } =
        s;
      return res.json({
        verified: false,
        smsMode: "unavailable",
        settings: {
          owner,
          phone,
          whatsapp,
          email,
          address,
          hours,
          terms,
          privacy,
        },
      });
    }
    res.status(503).json({ error: "Store sign-in is not yet available." });
  });
}
app.use((req, res, next) => {
  if (prod && !req.secure) return res.status(400).send("HTTPS required.");
  next();
});
app.post(
  "/api/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    await webhook(req.body, req.get("x-razorpay-signature") || "");
    res.sendStatus(200);
  },
);
app.use(
  "/api",
  async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (req.method !== "GET" && req.path !== "/oauth/apple/callback")
      check(req.get("origin") === origin, "Origin not allowed.", 403);
    if (req.method !== "GET") await limit("ip" + req.ip, 240, 60);
    next();
  },
  express.json({ limit: "600kb" }),
  express.urlencoded({ extended: false }),
);
auth(app);
app.use("/api", router);
app.use("/api", (req, res) => res.status(404).json({ error: "Unavailable." }));
app.get("/robots.txt", (req, res) =>
  res
    .type("txt")
    .send(
      "User-agent: *\nDisallow: /api/\nDisallow: /product/\nSitemap: " +
        origin +
        "/sitemap.xml",
    ),
);
app.get("/sitemap.xml", (req, res) =>
  res
    .type("xml")
    .send(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        ["/", "/privacy", "/terms", "/contact"]
          .map((p) => "<url><loc>" + origin + p + "</loc></url>")
          .join("") +
        "</urlset>",
    ),
);
if (web) app.use((req, res) => web.getRequestHandler()(req, res));
const errors: express.ErrorRequestHandler = (e, req, res, next) => {
  if (e instanceof Problem)
    return res.status(e.status).json({ error: e.message });
  if (e instanceof ZodError)
    return res.status(400).json({
      error:
        "Check " +
        (e.issues[0].path.join(".") || "input") +
        ". " +
        e.issues[0].message,
    });
  if (["23505", "23503", "23514"].includes(e.code))
    return res
      .status(409)
      .json({ error: "This record is already registered or in use." });
  console.error(req.path, prod ? e.code || e.name : e);
  res
    .status(500)
    .json({ error: "Unable to complete this request. Please try again." });
};
app.use(errors);
if (loginReady) streaming(server);
if (hasDatabase)
  setInterval(async () => {
    for (const table of ["tokens", "sessions", "limits"])
      await sql("delete from " + table + " where expires<now()");
  }, 3600000).unref();
server.listen(port, prod ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("Abhishek Jewellers " + origin),
);
