import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./style.css";
import "./store.css";
export const metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: "Abhishek Jewellers | Timeless Silver. Eternal Elegance.",
  description:
    "Explore Indian silver jewellery by Abhishek Jewellers. Contact Anil Patil for Payal, Kada and custom jewellery.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png" },
  openGraph: {
    title: "Abhishek Jewellers",
    description: "Timeless Silver. Eternal Elegance.",
    images: ["/silver-small.webp"],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
