import Experience from "../Experience";
export default function Page() {
  return <Experience />;
}

// The Cloudflare static shell handles direct links via SPA fallback.
export function generateStaticParams() {
  return [{ path: [] }];
}
