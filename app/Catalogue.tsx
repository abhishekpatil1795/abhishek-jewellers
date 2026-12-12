import { translate } from "./messages";
import { useEffect, useState } from "react";
import { Heart, Share2, Scan, SlidersHorizontal, X } from "lucide-react";
import { useAJ, wa, money, Row, form } from "./shared";
export function useLabels() {
  const { t } = useAJ();
  return {
    home: t("Home", "होम", "मुख्यपृष्ठ"),
    collections: t("Collections", "संग्रह", "संग्रह"),
    best: t("Best Sellers", "लोकप्रिय", "लोकप्रिय"),
    latest: t("New Arrivals", "नए डिज़ाइन", "नवीन दागिने"),
    market: t("Live Silver Rate", "चाँदी का भाव", "चांदीचा भाव"),
    custom: t("Custom Orders", "विशेष ऑर्डर", "खास ऑर्डर"),
    about: t("About Us", "हमारे बारे में", "आमच्याबद्दल"),
    account: t("My profile", "मेरी प्रोफ़ाइल", "माझी माहिती"),
    bag: t("Shopping bag", "शॉपिंग बैग", "खरेदी पिशवी"),
    wish: t("Wishlist", "पसंदीदा", "आवडते"),
    orders: t("My orders", "मेरे ऑर्डर", "माझ्या ऑर्डर"),
    seen: t("Recently viewed", "हाल में देखे गए", "अलीकडे पाहिलेले"),
    quotes: t("Quotations", "कोटेशन", "दरपत्रके"),
    alerts: t("Price alerts", "भाव अलर्ट", "दर सूचना"),
    requests: t("My enquiries", "मेरी पूछताछ", "माझ्या चौकशा"),
    addresses: t("Saved addresses", "पते", "पत्ते"),
    reviews: t("Customer reviews", "ग्राहक समीक्षा", "ग्राहक अभिप्राय"),
    size: t("Size", "आकार", "आकार"),
    available: t("In stock", "उपलब्ध", "उपलब्ध"),
    sold: t("Out of stock", "स्टॉक समाप्त", "संपले"),
    enquire: t("Enquire on WhatsApp", "WhatsApp पर पूछें", "WhatsApp वर विचारा"),
    save: t("Save", "सहेजें", "जतन करा"),
    submit: t("Submit", "भेजें", "पाठवा"),
    price: t("Price", "कीमत", "किंमत"),
    purity: t("Purity", "शुद्धता", "शुद्धता"),
    weight: t("Net weight", "शुद्ध वजन", "निव्वळ वजन"),
    share: t("Share", "साझा करें", "शेअर करा"),
    sample: t("Sample", "नमूना", "नमुना"),
    compare: t("Compare", "तुलना करें", "तुलना करा"),
  };
}
export function share(s: string) {
  if (navigator.share) navigator.share({ text: s }).catch(() => {});
  else prompt("Copy link", s);
}
export async function upload(f: File, store = false) {
  if (!f?.size) return;
  const r = await fetch("/api/upload" + (store ? "?scope=store" : ""), {
    method: "POST",
    body: f,
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d.path;
}
function Wish({ p }: { p: Row }) {
  const { data, run } = useAJ(),
    l = useLabels();
  const on = data.lists.some(
    (i: Row) => i.product === p.id && i.kind === "wish",
  );
  return (
    <button
      className="heart"
      aria-label={l.wish}
      aria-pressed={on}
      onClick={() => run("list", { product: p.id, kind: "wish", remove: on })}
    >
      <Heart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function list(data: Row, kind: string): Row[] {
  return data.lists
    .filter((i: Row) => i.kind === kind)
    .map((i: Row) => {
      const p = data.products.find((p: Row) => p.id === i.product);
      return p && { ...p, count: i.quantity, size: i.size };
    })
    .filter(Boolean);
}
export function Grid({ items, title }: { items: Row[]; title?: string }) {
  const { t, local } = useAJ(),
    l = useLabels();
  return (
    <div className="block">
      {title && <h2>{title}</h2>}
      <div className="grid">
        {items.map((p) => (
          <article key={p.id}>
            <a href={"/product/" + p.id}>
              <div className="tile">
                <img loading="lazy" src={p.images[0]} alt={local(p, "name")} />
                {p.sample && <small>{l.sample}</small>}
              </div>
              <h3>{local(p, "name")}</h3>
              <p>
                {p.net} g · {p.purity} ·{" "}
                {p.unit === "pair"
                  ? t("Pair", "जोड़ी", "जोडी")
                  : t("Single", "एक", "एक")}
              </p>
              <strong>{money(p.total)}</strong> {!p.quantity && l.sold}
            </a>
            <Wish p={p} />
          </article>
        ))}
      </div>
      {!items.length && (
        <p>
          {t("No pieces here yet.", "अभी कोई आभूषण नहीं।", "अद्याप दागिने नाहीत.")}
        </p>
      )}
    </div>
  );
}
export function Catalogue() {
  const { data, t, lang, local } = useAJ(),
    l = useLabels(),
    all: Row[] = data.products;
  const [f, set] = useState<Row>({
      category: new URLSearchParams(location.search).get("category") || "",
    }),
    [compare, choose] = useState<string[]>([]);
  const norm = (s: string) =>
    s.toLowerCase().replace(/pa+y[ae]l|anklets?|पैंजण|पायल/g, "payal");
  const categories: Row[] = data.categories;
  const cat = (p: Row) => categories.find((c) => c.id === p.category)!;
  const filtered = all
    .filter(
      (p) =>
        (!f.q ||
          norm(
            [
              p.name,
              p.sku,
              local(p, "name"),
              local(cat(p), "name"),
              cat(p).name,
              p.description,
            ].join(" "),
          ).includes(norm(f.q))) &&
        (!f.category || p.category === f.category) &&
        (!f.min || p.total >= +f.min) &&
        (!f.max || p.total <= +f.max) &&
        (!f.from || p.net >= +f.from) &&
        (!f.to || p.net <= +f.to) &&
        (!f.stock || p.quantity) &&
        (!f.size || p.sizes.includes(f.size)) &&
        ["style", "weightClass", "purity"].every((k) => !f[k] || p[k] == f[k]),
    )
    .sort((a, b) =>
      f.order === "low"
        ? a.total - b.total
        : f.order === "high"
          ? b.total - a.total
          : f.order === "popular"
            ? b.sales - a.sales || Number(b.featured) - Number(a.featured)
            : 0,
    );
  const select = (key: string, label: string, values: any[]) => (
    <select
      aria-label={label}
      value={f[key] || ""}
      onChange={(e) => set({ ...f, [key]: e.target.value })}
    >
      <option value="">{label}</option>
      {values.map((v) => (
        <option value={v.id || v} key={v.id || v}>
          {v.id ? local(v, "name") : translate(String(v), lang)}
        </option>
      ))}
    </select>
  );
  return (
    <section>
      <h1>{l.collections}</h1>
      <div className="row">
        <input
          type="search"
          placeholder={t(
            "Search Payal, Kada, SKU…",
            "पायल, कड़ा, SKU खोजें",
            "पैंजण, कडे, SKU शोधा",
          )}
          value={f.q || ""}
          onChange={(e) => set({ ...f, q: e.target.value })}
        />
        {select(
          "category",
          t("All categories", "सभी प्रकार", "सर्व प्रकार"),
          categories,
        )}
        {select("order", l.latest, [
          { id: "popular", name: l.best },
          { id: "low", name: l.price + " ↑" },
          { id: "high", name: l.price + " ↓" },
        ])}
      </div>
      <details>
        <summary>
          <SlidersHorizontal /> {t("Filters", "फ़िल्टर", "फिल्टर")}
        </summary>
        <div className="fields">
          {["min", "max", "from", "to"].map((k, i) => (
            <input
              key={k}
              type="number"
              min="0"
              value={f[k] || ""}
              placeholder={["₹ min", "₹ max", "g min", "g max"][i]}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
          ))}
          {["purity", "size", "style", "weightClass"].map((k, i) => (
            <div key={k}>
              {select(
                k,
                [
                  l.purity,
                  l.size,
                  t("Style", "शैली", "शैली"),
                  t("Weight", "वजन", "वजन"),
                ][i],
                [
                  ...new Set(
                    all.flatMap((p) => (k === "size" ? p.sizes : p[k])),
                  ),
                ],
              )}
            </div>
          ))}
          <label className="check">
            <input
              type="checkbox"
              checked={!!f.stock}
              onChange={(e) => set({ ...f, stock: e.target.checked })}
            />
            {l.available}
          </label>
          <button onClick={() => set({})}>
            {t("Clear", "हटाएँ", "साफ करा")}
          </button>
        </div>
      </details>
      <details>
        <summary>{l.compare}</summary>
        <div className="row">
          {all.map((p) => (
            <label key={p.id} className="check">
              <input
                type="checkbox"
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...compare, p.id]
                      : compare.filter((i) => i !== p.id),
                  )
                }
              />
              {local(p, "name")}
            </label>
          ))}
        </div>
        <Grid items={all.filter((p) => compare.includes(p.id))} />
      </details>
      <Grid items={filtered} />
      <button onClick={() => window.print()}>
        {t("Print / Save catalogue PDF", "कैटलॉग PDF", "कॅटलॉग PDF")}
      </button>
    </section>
  );
}
export function Reviews({ product }: { product?: string }) {
  const { data, t, run, say } = useAJ(),
    l = useLabels();
  const entries = data.reviews.filter(
    (r: Row) => !product || r.product === product,
  );
  return (
    <div className="block">
      <h2>{l.reviews}</h2>
      {entries.length ? (
        entries.map((r: Row, i: number) => (
          <blockquote key={i}>
            {r.photo && <img width="120" src={r.photo} alt="" />}
            <p>
              {"★".repeat(r.rating)} · {r.name}
            </p>
            {r.body}
          </blockquote>
        ))
      ) : (
        <p>
          {t(
            "No published reviews yet.",
            "अभी कोई समीक्षा प्रकाशित नहीं है।",
            "अद्याप अभिप्राय नाहीत.",
          )}
        </p>
      )}
      {product && (
        <details>
          <summary>{t("Write a review", "समीक्षा लिखें", "अभिप्राय द्या")}</summary>
          <form
            onSubmit={async (e) => {
              const b = form(e);
              try {
                await run(
                  "review",
                  { ...b, product, photo: await upload(b.photo as File) },
                  () =>
                    say(
                      t(
                        "Submitted for review.",
                        "समीक्षा के लिए भेजा।",
                        "तपासणीसाठी पाठवले.",
                      ),
                    ),
                );
              } catch (e: any) {
                say(e.message);
              }
            }}
          >
            <select name="rating">
              {[5, 4, 3, 2, 1].map((i) => (
                <option key={i} value={i}>
                  {"★".repeat(i)}
                </option>
              ))}
            </select>
            <textarea name="body" required />
            <input type="file" name="photo" accept="image/*" />
            <button className="primary">{l.submit}</button>
          </form>
        </details>
      )}
    </div>
  );
}
export function Product() {
  const { data, t, run, say, local } = useAJ(),
    l = useLabels(),
    id = location.pathname.split("/")[2],
    p = data.products.find((i: Row) => i.id === id);
  const [size, set] = useState(p?.sizes[0]),
    [zoom, open] = useState("");
  useEffect(() => {
    if (p) void run("list", { kind: "seen", product: id });
  }, [id]);
  if (!p)
    return (
      <section>
        <a href="/collections">{l.collections} →</a>
      </section>
    );
  const msg =
    "Hello Abhishek Jewellers,\nI am interested in " +
    p.name +
    "\nProduct ID: " +
    p.sku +
    "\nWeight: " +
    p.net +
    " g (" +
    p.unit +
    ")\nDisplayed price: " +
    money(p.total) +
    "\nSize: " +
    size +
    "\n" +
    location.href +
    "\nPlease confirm availability and final price. Thank you.";
  function add(go: boolean) {
    run("list", { product: id, size, kind: "bag" }, () => {
      if (go) location.assign("/bag");
      else say(t("Added to your bag", "बैग में जोड़ा", "पिशवीत जोडले"));
    });
  }
  return (
    <section>
      <div className="split">
        <div>
          <div className="gallery">
            {p.images.map((src: string) => (
              <button key={src} onClick={() => open(src)}>
                <img src={src} alt={p.name} />
                <Scan />
              </button>
            ))}
          </div>
          {p.video && <video controls src={p.video} />}
        </div>
        <div className="stack">
          <small>
            {p.sample && l.sample + " · "}
            {p.sku}
          </small>
          <h1>{local(p, "name")}</h1>
          <h3>
            {money(p.total)} ·{" "}
            {p.unit === "pair"
              ? t("Per pair", "प्रति जोड़ी", "प्रति जोडी")
              : t("Single piece", "एक नग", "एक नग")}
          </h3>
          <p>{local(p, "description")}</p>
          <p>
            {l.purity} {p.purity}/1000 · {t("Gross", "कुल", "एकूण")} {p.gross} g ·{" "}
            {l.weight} {p.net} g
          </p>
          {p.base != null && (
            <details>
              <summary>
                {t("Price breakdown", "कीमत का विवरण", "किमतीचा तपशील")}
              </summary>
              {["base", "making", "other", "discount", "tax"].map((k, i) => (
                <div key={k}>
                  {
                    [
                      t("Silver", "चाँदी", "चांदी"),
                      t("Making", "बनवाई", "मजुरी"),
                      t("Other", "अन्य", "इतर"),
                      t("Discount", "छूट", "सूट"),
                      t("Tax", "कर", "कर"),
                    ][i]
                  }{" "}
                  · {money(p[k])}
                </div>
              ))}
            </details>
          )}
          <label>
            {l.size}
            <select value={size} onChange={(e) => set(e.target.value)}>
              {p.sizes.map((s: string) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <details>
            <summary>
              {t("Size & care guide", "आकार और देखभाल", "आकार आणि काळजी")}
            </summary>
            {p.guide ||
              t(
                "Measure the circumference with a soft tape. Confirm fit with us.",
                "नरम टेप से माप लें।",
                "मऊ टेपने माप घ्या.",
              )}{" "}
            {p.care ||
              t(
                "Store dry and clean with a soft cloth.",
                "सूखा रखें और मुलायम कपड़े से साफ करें।",
                "कोरडे ठेवा व मऊ कापडाने पुसा.",
              )}
          </details>
          <p>
            {p.quantity ? l.available + " · " + p.quantity : l.sold}{" "}
            {p.delivery}
          </p>
          <a className="primary" href={wa(msg, data.settings.whatsapp)}>
            {l.enquire}
          </a>
          {p.quantity ? (
            <div className="row">
              <button className="secondary" onClick={() => add(false)}>
                {t("Add to bag", "बैग में डालें", "पिशवीत जोडा")}
              </button>
              {data.settings.mode && (
                <button className="primary" onClick={() => add(true)}>
                  {t("Buy now", "अभी खरीदें", "आता खरेदी करा")}
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={() =>
                run("alert", { product: id }, () => say(l.alerts + " ✓"))
              }
            >
              {t(
                "Notify when available",
                "उपलब्ध होने पर बताएँ",
                "उपलब्ध झाल्यावर कळवा",
              )}
            </button>
          )}
          <div className="row">
            <Wish p={p} />
            <button onClick={() => share(location.href)}>
              <Share2 />
              {l.share}
            </button>
            {p.custom && <a href="/#custom">{l.custom}</a>}
            <a href={"/api/qr/" + id} target="_blank">
              QR
            </a>
          </div>
        </div>
      </div>
      <Reviews product={id} />
      <Grid
        items={data.products
          .filter((a: Row) => a.id !== id)
          .sort(
            (a: Row, b: Row) =>
              Number(b.category === p.category) -
              Number(a.category === p.category),
          )
          .slice(0, 4)}
        title={t("You may also like", "आपको ये भी पसंद आएँगे", "तुम्हाला हेही आवडेल")}
      />
      <Grid
        title={l.seen}
        items={list(data, "seen")
          .filter((i) => i.id !== id)
          .slice(0, 4)}
      />
      {zoom && (
        <div className="zoom" role="dialog" onClick={() => open("")}>
          <button autoFocus onKeyDown={(e) => e.key === "Escape" && open("")}>
            <X />
          </button>
          <img src={zoom} alt={p.name} />
        </div>
      )}
    </section>
  );
}
