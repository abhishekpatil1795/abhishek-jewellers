import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const url = new URL(
  process.env.APP_URL || "https://silver.abhishek-jewellers.workers.dev",
);
const build = spawnSync(
  process.execPath,
  ["node_modules/next/dist/bin/next", "build", "--webpack"],
  {
    stdio: "inherit",
    env: { ...process.env, AJ_STATIC: "1", APP_URL: url.origin },
  },
);
if (build.status !== 0) process.exit(1);
writeFileSync(
  "out/robots.txt",
  "User-agent: *\nDisallow: /api/\nDisallow: /product/\nSitemap: " +
    url.origin +
    "/sitemap.xml\n",
);
writeFileSync(
  "out/sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ["/", "/privacy", "/terms", "/contact"]
      .map((p) => "<url><loc>" + url.origin + p + "</loc></url>")
      .join("") +
    "</urlset>",
);
