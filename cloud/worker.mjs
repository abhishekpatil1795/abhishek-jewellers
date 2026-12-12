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
    if (
      !env.EDGE_TOKEN ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.SUPABASE_URL || "")
    ) {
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
          { headers: { "Cache-Control": "no-store" } },
        );
      return fail("Store sign-in is not yet available.");
    }
    const headers = new Headers({
      "x-aj-gateway": env.EDGE_TOKEN,
      "x-aj-client": req.headers.get("cf-connecting-ip") || "unknown",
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
    const target =
      env.SUPABASE_URL + "/functions/v1/store" + url.pathname + url.search;
    try {
      const r = await fetch(target, {
        headers,
        method: req.method,
        body: req.body,
        redirect: "manual",
        signal: AbortSignal.timeout(30000),
      });
      const out = new Headers({
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      });
      for (const k of ["content-type", "location", "retry-after"])
        if (r.headers.has(k)) out.set(k, r.headers.get(k));
      for (const value of r.headers.getSetCookie())
        out.append("set-cookie", value);
      return new Response(r.body, { status: r.status, headers: out });
    } catch {
      return fail("The store is temporarily unavailable. Please try again.");
    }
  },
};
