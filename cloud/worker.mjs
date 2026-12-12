// The static asset service handles normal page requests and SPA deep links.
const fail = (error, status = 503) =>
  Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.origin !== env.APP_URL || !url.pathname.startsWith("/api/"))
      return fail("Unavailable.", 404);
    if (!["GET", "POST"].includes(req.method))
      return fail("Method not allowed.", 405);
    const oauth = url.pathname === "/api/oauth/apple/callback";
    const webhook = url.pathname === "/api/webhook";
    if (
      req.method === "POST" &&
      !oauth &&
      !webhook &&
      req.headers.get("origin") !== env.APP_URL
    )
      return fail("Origin not allowed.", 403);
    function fallback() {
      if (url.pathname === "/api/state" && req.method === "GET")
        return Response.json(
          {
            verified: false,
            smsMode: "unavailable",
            settings: {
              owner: "Anil Patil",
              phone: "+91 9921416666",
              whatsapp: "919921416666",
              email: "abhishekjewelers1@gmail.com",
            },
          },
          {
            headers: { "Cache-Control": "no-store", "X-AJ-Source": "fallback" },
          },
        );
      return fail("Store sign-in is not yet available.");
    }
    if (
      !env.EDGE_TOKEN ||
      !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(env.RENDER_URL || "")
    )
      return fallback();
    const headers = new Headers({
      "x-aj-gateway": env.EDGE_TOKEN,
      "x-aj-client": req.headers.get("cf-connecting-ip") || "unknown",
      origin: env.APP_URL,
    });
    for (const name of [
      "content-type",
      "cookie",
      "user-agent",
      "x-razorpay-signature",
    ]) {
      const v = req.headers.get(name);
      if (v) headers.set(name, v);
    }
    if (Number(req.headers.get("content-length")) > 16777216)
      return fail("File too large.", 413);
    const target = env.RENDER_URL + url.pathname + url.search;
    const socket = req.headers.get("upgrade")?.toLowerCase() === "websocket";
    if (socket) {
      if (
        req.headers.get("origin") !== env.APP_URL ||
        url.pathname !== "/api/feed"
      )
        return fail("Forbidden.", 403);
      headers.set("upgrade", "websocket");
    }
    try {
      const r = await fetch(target, {
        headers,
        method: req.method,
        body: req.body,
        redirect: "manual",
        signal: AbortSignal.timeout(90000),
      });
      if (r.status === 101) return r;
      if (!r.ok && url.pathname === "/api/state") return fallback();
      const out = new Headers({
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-AJ-Source": "render",
      });
      for (const k of ["content-type", "location", "retry-after"])
        if (r.headers.has(k)) out.set(k, r.headers.get(k));
      for (const value of r.headers.getSetCookie())
        out.append("set-cookie", value);
      return new Response(r.body, { status: r.status, headers: out });
    } catch {
      return fallback();
    }
  },
};
