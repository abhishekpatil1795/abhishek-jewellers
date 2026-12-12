export default {
  ...(process.env.AJ_STATIC === "1" ? { output: "export" } : {}),
  devIndicators: false,
  poweredByHeader: false,
  images: { unoptimized: true },
  experimental: { cpus: 2 },
};
