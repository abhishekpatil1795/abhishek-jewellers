import { useEffect, useState } from "react";
import {
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  Menu,
  ArrowRight,
} from "lucide-react";
import dynamic from "next/dynamic";
import { Brand, Links, Row, ToolsPanel, useAJ } from "./shared";
import {
  Catalogue,
  Grid,
  Product,
  Reviews,
  useLabels,
  list,
} from "./Catalogue";
import { Contact } from "./Public";
import Market, { Ticker, useFeed } from "./Market";
import Account, { Enquiry } from "./Account";
const Admin = dynamic(() => import("./Admin"));
function Home({ tick }: { tick: Row }) {
  const { data, t, local } = useAJ(),
    l = useLabels(),
    s = data.settings,
    all: Row[] = data.products;
  const [slide, set] = useState(0);
  const banners = [
    {
      title: t(
        "Elegance That Adorns Every Step.",
        "हर कदम पर सुंदरता।",
        "प्रत्येक पावलात सौंदर्य.",
      ),
      subtitle: t(
        "Discover beautifully crafted silver jewellery, where tradition meets timeless sophistication.",
        "चाँदी के सुंदर आभूषणों में खोजें परंपरा और शाश्वत सौंदर्य का संगम।",
        "परंपरा आणि शाश्वत सौंदर्याचा संगम असलेले चांदीचे दागिने पाहा.",
      ),
      image: "/silver.webp",
    },
    ...data.banners.map((b: Row) => b.data),
  ];
  const b = banners[slide] || banners[0];
  const categories = [
    "Payal",
    "Gola Payal",
    "Adjustable Payal",
    "Silver Kada",
    "Bridal Collection",
    "Kids Collection",
    "Traditional Collection",
    "Custom Designs",
  ];
  return (
    <>
      <div className="hero">
        <img src={b.image} alt="" />
        <div>
          <small>{s.offer || s.festival || "ABHISHEK JEWELLERS"}</small>
          <h1>{local(b, "title")}</h1>
          <p>{b.subtitle}</p>
          <div className="row">
            <a className="secondary" href="/collections">
              {t("Explore Collection", "संग्रह देखें", "संग्रह पहा")} <ArrowRight />
            </a>
            <a href="#market">
              {t("View Live Silver Rate", "चाँदी का भाव देखें", "चांदीचा दर पहा")}
            </a>
          </div>
          {banners.length > 1 && (
            <div className="dots">
              {banners.map((_, i) => (
                <button
                  key={i}
                  aria-pressed={i === slide}
                  aria-label={"Banner " + (i + 1)}
                  onClick={() => set(i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      <section>
        <h2>{t("Shop by Category", "श्रेणियाँ", "प्रकार निवडा")}</h2>
        <div className="cats">
          {[...data.categories]
            .sort(
              (a, b) =>
                (categories.indexOf(a.name) + 1 || 99) -
                (categories.indexOf(b.name) + 1 || 99),
            )
            .filter(
              (c) =>
                categories.includes(c.name) ||
                all.some((p) => p.category === c.id),
            )
            .map((c: Row, i) => {
              const p = all.find((p) => p.category === c.id);
              return (
                <a
                  href={
                    c.name === "Custom Designs"
                      ? "#custom"
                      : "/collections?category=" + c.id
                  }
                  key={c.id}
                >
                  <img
                    loading="lazy"
                    src={
                      p?.images[0] ||
                      ["/silver-small.webp", "/slide0.webp", "/slide1.webp"][
                        i % 3
                      ]
                    }
                    alt=""
                  />
                  {local(c, "name")}
                </a>
              );
            })}
        </div>
        <div id="best">
          <Grid
            title={l.best}
            items={all
              .filter((p) => p.featured || p.sales)
              .sort((a, b) => b.sales - a.sales)
              .slice(0, 8)}
          />
        </div>
        <div id="latest">
          <Grid title={l.latest} items={all.slice(0, 4)} />
        </div>
        <Grid
          title={t("Signature Collection", "विशिष्ट संग्रह", "विशेष संग्रह")}
          items={all.filter((p) => p.signature)}
        />
        <Market d={tick} />
        <Enquiry custom />
        {s.claims && (
          <div className="block">
            <h2>{t("Why choose us", "हमें क्यों चुनें", "आमची निवड का करावी")}</h2>
            <p className="prose">{s.claims}</p>
          </div>
        )}
        <Reviews />
        <div className="block split" id="about">
          <div>
            <h2>{l.about}</h2>
            <p className="prose">
              {local(s, "about") === s.about &&
              s.about.startsWith("Welcome to Abhishek Jewellers, where")
                ? t(
                    s.about,
                    "अभिषेक ज्वेलर्स में आपका स्वागत है, जहाँ चाँदी की शाश्वत सुंदरता भारतीय परंपरा की समृद्धि से मिलती है।\n\nहमारे संग्रह में हर पीढ़ी और अवसर के लिए पायल, गोला पायल, एडजस्टेबल पायल, कड़े और चाँदी के सुंदर आभूषण हैं।\n\nआभूषण हमारे लिए संस्कृति, भावना, उत्सव और व्यक्तित्व का प्रतिबिंब हैं। हमारा उद्देश्य हर कदम, हर उत्सव और हर खास पल को चाँदी की सुंदरता से चमकाना है।",
                    "अभिषेक ज्वेलर्समध्ये आपले स्वागत आहे. येथे चांदीचे शाश्वत सौंदर्य आणि समृद्ध भारतीय परंपरा एकत्र येतात.\n\nआमच्या संग्रहात प्रत्येक पिढीसाठी आणि प्रसंगासाठी पैंजण, गोला पैंजण, समायोज्य पैंजण, कडे आणि चांदीचे सुंदर दागिने आहेत.\n\nदागिने हे संस्कृती, भावना, उत्सव आणि व्यक्तिमत्त्वाचे प्रतिबिंब आहेत. प्रत्येक पाऊल, उत्सव आणि खास क्षण चांदीच्या सौंदर्याने उजळवणे हे आमचे ध्येय आहे.",
                  )
                : local(s, "about")}
            </p>
          </div>
          <div>
            {s.ownerPhoto ? (
              <img className="owner" src={s.ownerPhoto} alt={s.owner} />
            ) : (
              <div className="owner">
                <UserRound />
              </div>
            )}
            <Contact />
            <div className="row">
              {s.gallery
                ?.split(",")
                .filter(Boolean)
                .map((path: string) => (
                  <img
                    key={path}
                    width="160"
                    alt="Abhishek Jewellers"
                    src={path}
                  />
                ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
export default function Store() {
  const { data, t, run, local } = useAJ(),
    s = data.settings,
    l = useLabels(),
    tick = useFeed(),
    page = location.pathname.split("/")[1] || "home";
  const [menu, toggle] = useState(false);
  useEffect(() => {
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    if (
      data.user.prefs.analytics &&
      /^G-[A-Z0-9]+$/.test(s.analytics) &&
      !document.querySelector("#analytics")
    ) {
      const el = document.createElement("script");
      el.src = "https://www.googletagmanager.com/gtag/js?id=" + s.analytics;
      el.id = "analytics";
      document.head.append(el);
      const w = window as any;
      w.dataLayer = w.dataLayer || [];
      function gtag(...args: any[]) {
        w.dataLayer.push(arguments);
      }
      gtag("js", new Date());
      gtag("config", s.analytics, {
        page_location: location.origin,
        page_title: "AJ Store",
      });
    }
  }, [data.user.prefs.analytics]);
  const nav = (
    <>
      {[
        "home",
        "collections",
        "best",
        "latest",
        "market",
        "custom",
        "about",
      ].map((key, i) => (
        <a
          key={key}
          onClick={() => toggle(false)}
          href={i === 0 ? "/" : i === 1 ? "/collections" : "/#" + key}
        >
          {(l as Row)[key]}
        </a>
      ))}
    </>
  );
  return (
    <div className="shop">
      <Ticker d={tick} />
      <header>
        <button
          aria-label="Menu"
          className="menu"
          onClick={() => toggle(!menu)}
        >
          <Menu />
        </button>
        <a href="/">
          <Brand />
        </a>
        <nav className={menu ? "open" : ""}>{nav}</nav>
        <div className="row">
          {[Search, Heart, ShoppingBag, UserRound].map((Icon, i) => (
            <a
              key={i}
              aria-label={[l.collections, l.wish, l.bag, l.account][i]}
              href={["/collections", "/wish", "/bag", "/account"][i]}
            >
              <Icon />
              {(i === 2 && list(data, "bag").length) || ""}
            </a>
          ))}
        </div>
      </header>
      <div className="utility">
        {data.products.some((p: Row) => p.sample) && (
          <small>
            {t(
              "Development samples · Illustrative prices",
              "नमूने · उदाहरण मूल्य",
              "नमुने · उदाहरण किंमती",
            )}
          </small>
        )}
        <ToolsPanel />
      </div>
      <main>
        {page === "admin" && data.user.role ? (
          <Admin />
        ) : page === "collections" ? (
          <Catalogue />
        ) : page === "product" ? (
          <Product />
        ) : ["home", "login", "reset"].includes(page) ? (
          <Home tick={tick} />
        ) : (
          <Account page={page} />
        )}
      </main>
      <footer>
        <Brand />
        <div className="row">{nav}</div>
        <div className="row">
          {data.categories.map((c: Row) => (
            <a href={"/collections?category=" + c.id} key={c.id}>
              {local(c, "name")}
            </a>
          ))}
        </div>
        <div>
          {s.owner} · {s.phone} · {s.email}
        </div>
        <div className="row">
          <a href="/shipping">{t("Shipping", "डिलीवरी", "वितरण")}</a>
          <a href="/cancellation">{t("Cancellation", "रद्द करना", "रद्द करणे")}</a>
          <a href="/returns">{t("Returns & exchanges", "वापसी", "परतावा")}</a>
          <a href="/disclaimer">
            {t(
              "Silver rate disclaimer",
              "चाँदी के भाव की सूचना",
              "चांदीच्या दराविषयी",
            )}
          </a>
          <a href="/account#support">{t("Support", "सहायता", "मदत")}</a>
        </div>
        <button onClick={() => run("newsletter", { remove: data.subscribed })}>
          {data.subscribed
            ? t("Unsubscribe", "सदस्यता रद्द करें", "सदस्यता रद्द करा")
            : t("Subscribe to newsletter", "समाचार प्राप्त करें", "बातम्या मिळवा")}
        </button>
        <Links />
        <small>Copyright © Abhishek Jewellers. All Rights Reserved.</small>
      </footer>
    </div>
  );
}
