import { translate } from "./messages";
import { useState } from "react";
import { api, form, money, Row, useAJ, wa } from "./shared";
import { list, Grid, useLabels, share, upload } from "./Catalogue";
export function Enquiry({ custom = false }: { custom?: boolean }) {
  const { data, t, local, say, run } = useAJ(),
    l = useLabels();
  const [kind, set] = useState(custom ? "Custom" : "Support");
  return (
    <div className="block" id={custom ? "custom" : "support"}>
      <h2>
        {custom
          ? l.custom
          : t("How can we help?", "हम कैसे मदद करें?", "आम्ही कशी मदत करू?")}
      </h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          const el = e.currentTarget,
            b = form(e);
          try {
            await run(
              "enquiry",
              { ...b, kind, photo: await upload(b.photo as File) },
              () => {
                el.reset();
                say(
                  t(
                    "Request received. View it in My enquiries.",
                    "अनुरोध प्राप्त हुआ।",
                    "विनंती मिळाली.",
                  ),
                );
              },
            );
          } catch (e: any) {
            say(e.message);
          }
        }}
      >
        {custom ? (
          <div className="fields">
            <label>
              {t("Jewellery type", "आभूषण", "दागिना")}
              <select name="type">
                {data.categories.map((c: Row) => (
                  <option key={c.id}>{local(c, "name")}</option>
                ))}
              </select>
            </label>
            <label>
              {l.weight} (g)
              <input name="weight" type="number" min="0" step=".1" />
            </label>
            <label>
              {t("Budget", "बजट", "बजेट")} (₹)
              <input name="budget" type="number" min="0" />
            </label>
            <label>
              {l.size}
              <input name="size" />
            </label>
            <label>
              {t("Reference image", "फोटो", "छायाचित्र")}
              <input name="photo" type="file" accept="image/*" />
            </label>
          </div>
        ) : (
          <>
            <select value={kind} onChange={(e) => set(e.target.value)}>
              <option value="Support">
                {t("Customer support", "सहायता", "मदत")}
              </option>
              <option value="Appointment">
                {t(
                  "Request a store visit",
                  "दुकान पर मिलने का अनुरोध",
                  "दुकान भेटीची विनंती",
                )}
              </option>
            </select>
            {kind === "Appointment" && (
              <input required type="datetime-local" name="date" />
            )}
          </>
        )}
        <label>
          {t("Message", "संदेश", "संदेश")}
          <textarea name="body" required maxLength={2000} />
        </label>
        <div className="row">
          <button className="primary">{l.submit}</button>
          <button
            type="button"
            className="secondary"
            onClick={(e) => {
              const f = new FormData(e.currentTarget.form!);
              window.open(
                wa(
                  "Hello Abhishek Jewellers, " +
                    kind +
                    "\n" +
                    [...f.entries()]
                      .filter(([k]) => k !== "photo")
                      .map(([k, v]) => k + " · " + v)
                      .join("\n"),
                  data.settings.whatsapp,
                ),
                "_blank",
                "noopener",
              );
            }}
          >
            {l.enquire}
          </button>
        </div>
      </form>
    </div>
  );
}
function Addresses() {
  const { data, run, t } = useAJ(),
    l = useLabels();
  return (
    <div className="stack">
      <h3>{l.addresses}</h3>
      {data.addresses.map((a: Row) => (
        <div className="row" key={a.id}>
          {a.address} · {a.pin}
          <button onClick={() => run("address", { id: a.id, remove: true })}>
            ×
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          const el = e.currentTarget;
          run("address", form(e), () => el.reset());
        }}
      >
        <textarea
          name="address"
          placeholder={t("Full delivery address", "पूरा पता", "पूर्ण पत्ता")}
          minLength={8}
          required
        />
        <input
          name="pin"
          placeholder="PIN"
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          required
        />
        <button className="secondary">{l.save}</button>
      </form>
    </div>
  );
}
function Document({ o }: { o: Row }) {
  const { data, t, local } = useAJ(),
    s = data.settings;
  return (
    <div className="paper">
      <h3>
        {o.number
          ? t("Invoice", "चालान", "चलन") + " #" + o.number
          : t("Quotation", "कोटेशन", "दरपत्रक")}
      </h3>
      <b>Abhishek Jewellers</b>
      <p>
        {s.address} {s.taxId} · {s.phone}
      </p>
      <p>
        {o.address?.name || data.user.name} {o.address?.address}{" "}
        {o.address?.pin}
      </p>
      <small>
        {o.id} · {o.expires ? t("Valid until", "मान्य समय", "वैधता") + " " : ""}
        {new Date(o.issued || o.expires || o.created).toLocaleString("en-IN")}
      </small>
      {o.items.map((i: Row) => (
        <p key={i.id + i.size}>
          {i.sku} · {i.name} · {i.size} · {i.quantity} × {money(i.total)}{" "}
          {i.tax != null && " · " + t("Tax", "कर", "कर") + " " + money(i.tax)}
        </p>
      ))}
      <h3>{money(o.total)}</h3>
      <button
        onClick={(e) => {
          const el = e.currentTarget.parentElement!;
          el.classList.add("print");
          window.print();
          el.classList.remove("print");
        }}
      >
        {t("Print / Save PDF", "प्रिंट / PDF", "प्रिंट / PDF")}
      </button>
    </div>
  );
}
function Bag() {
  const { data, t, run, say, local } = useAJ(),
    l = useLabels(),
    s = data.settings,
    items = list(data, "bag");
  const [q, quote] = useState<Row>();
  async function checkout(o: Row) {
    if (!o.key) {
      location.assign("/orders");
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onerror = () =>
      say(
        t(
          "Contact us to check payment status",
          "भुगतान के लिए संपर्क करें",
          "पैसे भरण्यासाठी संपर्क साधा",
        ),
      );
    script.onload = () =>
      new (window as any).Razorpay({
        key: o.key,
        amount: Math.round(+o.total * 100),
        currency: "INR",
        name: "Abhishek Jewellers",
        order_id: o.provider,
        handler: (b: Row) =>
          run("verify", { id: o.id, ...b }, () => location.assign("/orders")),
        modal: { ondismiss: () => location.assign("/orders") },
      }).open();
    document.body.appendChild(script);
  }
  return (
    <div className="stack">
      {items.length === 0 ? (
        <a href="/collections">{l.collections} →</a>
      ) : (
        <>
          {items.map((p) => (
            <div className="row" key={p.id + p.size}>
              <img width="90" src={p.images[0]} alt="" />
              <a href={"/product/" + p.id}>
                {local(p, "name")} · {p.size} · {money(p.total)}
              </a>
              <select
                aria-label="Quantity"
                value={p.count}
                onChange={(e) => {
                  quote(undefined);
                  run("list", {
                    kind: "bag",
                    product: p.id,
                    quantity: +e.target.value,
                    size: p.size,
                  });
                }}
              >
                {Array.from({ length: Math.min(p.quantity, 50) }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  quote(undefined);
                  run("list", {
                    kind: "bag",
                    product: p.id,
                    size: p.size,
                    remove: true,
                  });
                }}
              >
                ×
              </button>
            </div>
          ))}
          <button className="primary" onClick={() => run("quote", {}, quote)}>
            {t("Get a quotation", "कोटेशन लें", "दरपत्रक मिळवा")}
          </button>
          <a
            className="secondary"
            href={wa(
              "Hello Abhishek Jewellers, please confirm availability and prices.\n" +
                items
                  .map((p) => p.sku + " · " + p.size + " × " + p.count)
                  .join("\n"),
              s.whatsapp,
            )}
          >
            {l.enquire}
          </a>
        </>
      )}
      {q && (
        <>
          <Document o={q} />
          {s.mode && (
            <>
              <Addresses />
              {!!data.addresses.length && (
                <form
                  onSubmit={(e) =>
                    run("checkout", { ...form(e), quote: q.id }, checkout)
                  }
                >
                  <label>
                    {t("Ship to", "डिलीवरी पता", "वितरण पत्ता")}
                    <select name="address">
                      {data.addresses.map((a: Row) => (
                        <option value={a.id} key={a.id}>
                          {a.address} · {a.pin}
                        </option>
                      ))}
                    </select>
                  </label>
                  <select name="method">
                    {s.cod && (
                      <option value="cod">
                        {t(
                          "Cash on delivery",
                          "डिलीवरी पर भुगतान",
                          "वितरणावेळी पैसे द्या",
                        )}
                      </option>
                    )}
                    {s.online && (
                      <option value="online">
                        Razorpay · UPI / Cards / Net banking
                      </option>
                    )}
                  </select>
                  <label className="check">
                    <input type="checkbox" required />
                    {t(
                      "I accept the store terms and policies",
                      "मुझे शर्तें स्वीकार हैं",
                      "मला अटी मान्य आहेत",
                    )}
                  </label>
                  <button className="primary">
                    {t("Place order", "ऑर्डर करें", "ऑर्डर द्या")} · {money(q.total)}
                  </button>
                </form>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
export default function Account({ page }: { page: string }) {
  const { data, t, lang, run, say } = useAJ(),
    l = useLabels(),
    u = data.user;
  const paths = [
    "account",
    "wish",
    "bag",
    "orders",
    "addresses",
    "seen",
    "alerts",
    "requests",
    "quotes",
  ];
  return (
    <section className="account">
      <nav>
        {paths.map((k) => (
          <a key={k} href={"/" + k} className={page === k ? "active" : ""}>
            {(l as Row)[k]}
          </a>
        ))}
        {u.role && <a href="/admin">Admin</a>}
        <button
          onClick={() => run("logout", {}, () => location.assign("/login"))}
        >
          {t("Sign out", "साइन आउट", "बाहेर पडा")}
        </button>
      </nav>
      <div className="stack">
        <h1>{(l as Row)[page] || l.account}</h1>
        {page === "account" && (
          <>
            <p>
              {u.email} · {u.phone}
            </p>
            <form
              onSubmit={(e) => {
                const b = form(e);
                run(
                  "profile",
                  {
                    name: b.name,
                    prefs: {
                      email: !!b.email,
                      wa: !!b.wa,
                      analytics: !!b.analytics,
                    },
                  },
                  () => say(l.save + " ✓"),
                );
              }}
            >
              <label>
                {t("Name", "नाम", "नाव")}
                <input name="name" defaultValue={u.name} required />
              </label>
              <h3>{t("Notification preferences", "सूचनाएँ", "सूचना")}</h3>
              {["email", "wa", "analytics"].map((k, i) => (
                <label className="check" key={k}>
                  <input type="checkbox" name={k} defaultChecked={u.prefs[k]} />
                  {["Email", "WhatsApp", "Google Analytics"][i]}
                </label>
              ))}
              <button className="primary">{l.save}</button>
            </form>
            {data.notifications.map((n: Row) => (
              <p key={n.id}>{translate(n.body, lang)}</p>
            ))}
            <Enquiry />
            <button
              onClick={() =>
                confirm(
                  t(
                    "Permanently delete your account?",
                    "खाता हटाएँ?",
                    "खाते हटवायचे?",
                  ),
                ) && run("delete", {}, () => location.assign("/"))
              }
            >
              {t("Delete account", "खाता हटाएँ", "खाते हटवा")}
            </button>
          </>
        )}
        {page === "addresses" && <Addresses />}
        {page === "bag" && <Bag />}
        {["wish", "seen"].includes(page) && (
          <>
            <Grid items={list(data, page)} />
            {page === "wish" && (
              <button
                onClick={() =>
                  share(
                    list(data, page)
                      .map((p) => location.origin + "/product/" + p.id)
                      .join("\n"),
                  )
                }
              >
                {l.share}
              </button>
            )}
            <a href="/collections">{l.collections} →</a>
          </>
        )}
        {page === "alerts" && (
          <>
            {data.alerts.map((a: Row) => (
              <div className="row" key={a.id}>
                {a.below
                  ? "MCX < " + money(a.below)
                  : data.products.find((p: Row) => p.id === a.product)?.name}
                <button
                  onClick={() => run("alert", { remove: true, id: a.id })}
                >
                  ×
                </button>
              </div>
            ))}
            <a href="/#market">{l.market} →</a>
          </>
        )}
        {page === "requests" && (
          <>
            {data.requests.map((r: Row) => (
              <p key={r.id}>
                {translate(r.kind, lang)} · {r.data.body} ·{" "}
                {translate(r.status, lang)}
              </p>
            ))}
            <a href="/#custom">{l.custom} →</a>
          </>
        )}
        {page === "quotes" &&
          data.quotes.map((o: Row) => <Document key={o.id} o={o} />)}
        {page === "orders" &&
          data.orders.map((o: Row) => (
            <div key={o.id}>
              <strong>
                {translate(o.status, lang)} · {o.tracking}
              </strong>
              {o.number ? (
                <Document o={o} />
              ) : (
                <p>
                  {o.id} · {money(o.total)}
                </p>
              )}
              {["Paid", "COD"].includes(o.status) && (
                <button onClick={() => run("cancel", { id: o.id })}>
                  {t(
                    "Request cancellation",
                    "रद्द करने का अनुरोध",
                    "रद्द करण्याची विनंती",
                  )}
                </button>
              )}
            </div>
          ))}
        {["orders", "quotes", "requests", "alerts"].includes(page) &&
          !data[page].length && (
            <p>{t("Nothing here yet.", "अभी कुछ नहीं है।", "अजून काही नाही.")}</p>
          )}
      </div>
    </section>
  );
}
