import { useEffect, useState } from "react";
import { api, form, money, Row, useAJ } from "./shared";
import { upload } from "./Catalogue";
const title = (s: string) =>
  (
    ({
      mode: "Enable shopping",
      cod: "Cash on delivery",
      approved: "I have approved the policies and fulfilment setup",
      auto: "Use live MCX futures for retail pricing",
      fine: "Rate is for fine silver · adjust once for product purity",
      rate: "Manual retail ₹/g",
      premium: "MCX premium ₹/g",
      breakdown: "Show itemized pricing",
      tax: "Tax %",
      landing: "Public business homepage",
      price: "Fixed final price ₹ · 0 uses rate",
      sizes: "Sizes · comma separated",
      images: "Store image paths · comma separated",
      pins: "Serviceable PIN codes · comma separated",
      whatsapp: "WhatsApp · digits with country code",
      claims: "Owner-verified reasons to choose us",
      analytics: "Analytics measurement ID",
      name_hi: "Name in Hindi",
      name_mr: "Name in Marathi",
      sku: "SKU",
    }) as Row
  )[s] || s.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
function fields(keys: string, value: Row = {}, kind = "text") {
  return keys.split(" ").map((k) =>
    kind === "checkbox" ? (
      <label className="check" key={k}>
        <input name={k} type="checkbox" defaultChecked={value[k]} />
        {title(k)}
      </label>
    ) : (
      <label key={k}>
        {title(k)}
        {kind === "area" ? (
          <textarea name={k} defaultValue={value[k]} />
        ) : (
          <input
            type={kind}
            name={k}
            defaultValue={
              value[k] ?? (kind === "number" && k !== "tax" ? 0 : "")
            }
            min={kind === "number" ? 0 : undefined}
            step="any"
            required={[
              "name",
              "sku",
              "sizes",
              "purity",
              "net",
              "gross",
            ].includes(k)}
          />
        )}
      </label>
    ),
  );
}
export default function Admin() {
  const { data, say, run, busy } = useAJ(),
    owner = data.user.role === "owner";
  const [a, set] = useState<Row>(),
    [tab, select] = useState("Overview"),
    [p, edit] = useState<Row>({}),
    [uploading, wait] = useState(false);
  async function load() {
    try {
      set(await api("admin"));
    } catch (e: any) {
      say(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(action: string, b: Row) {
    return run("admin/" + action, b, () => {
      load();
      say("Saved");
      edit({});
    });
  }
  if (!a) return <section>Loading…</section>;
  const s = a.config,
    all: Row[] = a.products,
    orders: Row[] = a.orders,
    paid = orders.filter((o) =>
      ["Paid", "Delivered", "Shipped"].includes(o.status),
    );
  const tabs = [
    "Overview",
    "Orders",
    "Requests",
    "Reviews",
    ...(owner
      ? [
          "Products",
          "Categories",
          "Pricing",
          "Business",
          "Banners",
          "Customers",
          "Audit",
        ]
      : []),
  ];
  const flags = (keys: string, b: Row) =>
    Object.fromEntries(
      keys
        .split(" ")
        .filter(Boolean)
        .map((k) => [k, !!b[k]]),
    );
  const submit = (
    <button className="primary" disabled={busy || uploading}>
      {uploading ? "Uploading…" : "Save"}
    </button>
  );
  const pins = "auto fine breakdown",
    modes = "landing mode cod approved";
  async function saveProduct(e: React.FormEvent<HTMLFormElement>) {
    const el = e.currentTarget,
      b: Row = form(e);
    try {
      wait(true);
      const files = Array.from(
        (el.elements.namedItem("photos") as HTMLInputElement).files || [],
      );
      const images = String(b.images)
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      for (const file of files) images.push(await upload(file, true));
      const video = (await upload(b.movie, true)) || p.video;
      await save("product", {
        ...b,
        id: p.id,
        images,
        video,
        tax: b.tax === "" ? null : b.tax,
        sizes: b.sizes.split(",").map((x: string) => x.trim()),
        ...flags("featured signature custom", b),
        sample: p.sample || false,
      });
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  function report(len: number) {
    const map: Row = {};
    for (const o of paid) {
      const k = new Date(new Date(o.created).getTime() + 19800000)
        .toISOString()
        .slice(0, len);
      map[k] = (map[k] || 0) + Number(o.total);
    }
    return Object.keys(map).map((k) => (
      <p key={k}>
        {k} · {money(map[k])}
      </p>
    ));
  }
  const metrics: Row = {
    Registered: a.totals.registered,
    Verified: a.totals.verified,
    Products: all.length,
    Orders: orders.length,
    Sales: money(paid.reduce((n, o) => n + Number(o.total), 0)),
    Enquiries: a.requests.length,
    Inventory: money(all.reduce((n, p) => n + p.quantity * p.total, 0)),
    "Retail / g": s.rate ? money(s.rate) : "—",
  };
  return (
    <section className="account admin">
      <nav>
        {tabs.map((k) => (
          <button
            className={tab === k ? "active" : ""}
            key={k}
            onClick={() => select(k)}
          >
            {k}
          </button>
        ))}
      </nav>
      <div className="stack" key={tab}>
        <small>AJ / {data.user.role}</small>
        <h1>{tab}</h1>
        {tab === "Overview" && (
          <>
            <div className="fields">
              {Object.keys(metrics).map((k) => (
                <div className="paper" key={k}>
                  {k}
                  <h3>{metrics[k]}</h3>
                </div>
              ))}
            </div>
            <h3>Low stock · 3 or fewer</h3>
            {all
              .filter((p) => p.quantity <= 3)
              .map((p) => (
                <p key={p.id}>
                  {p.sku} · {p.quantity}
                </p>
              ))}
            <h3>Best sellers</h3>
            {all
              .filter((p) => p.sales)
              .sort((a, b) => b.sales - a.sales)
              .map((p) => (
                <p key={p.id}>
                  {p.name} · {p.sales}
                </p>
              ))}
            <h3>Sales by day</h3>
            {report(10)}
            <h3>Sales by month</h3>
            {report(7)}
            <h3>Verified sign-ins</h3>
            {a.visits.map((r: Row) => (
              <p key={r.day}>
                {String(r.day).slice(0, 10)} · {r.n}
              </p>
            ))}
          </>
        )}
        {tab === "Products" && (
          <>
            <div className="row">
              <button onClick={() => edit({})}>+ New product</button>
              {all.map((i) => (
                <button key={i.id} onClick={() => edit(i)}>
                  {i.sku} · {i.name}
                </button>
              ))}
            </div>
            <form key={p.id || "new"} onSubmit={saveProduct}>
              <h3>{p.name || "New product"}</h3>
              <div className="fields">
                {fields(
                  "name sku name_hi name_mr sizes delivery guide care images",
                  p,
                )}
                <label>
                  Category
                  <select name="category" defaultValue={p.category}>
                    {data.categories.map((c: Row) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                {Object.entries({
                  unit: ["pair", "single"],
                  style: ["Traditional", "Modern"],
                  weightClass: ["Light", "Heavy"],
                  makingType: ["fixed", "gram", "percent"],
                }).map(([k, v]) => (
                  <label key={k}>
                    {title(k)}
                    <select name={k} defaultValue={p[k]}>
                      {v.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                ))}
                {fields(
                  "quantity gross net purity price making other discount tax",
                  p,
                  "number",
                )}
                {fields("description description_hi description_mr", p, "area")}
                {fields("featured signature custom", p, "checkbox")}
                <label>
                  Add images
                  <input
                    name="photos"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
                <label>
                  Video
                  <input type="file" name="movie" accept="video/mp4" />
                </label>
              </div>
              {submit}
            </form>
            {p.id && (
              <div className="row">
                <a href={"/api/qr/" + p.id}>Product QR</a>
                <button
                  onClick={() =>
                    confirm("Archive " + p.sku + "?") &&
                    save("archive", { id: p.id })
                  }
                >
                  Archive
                </button>
              </div>
            )}
            <details>
              <summary>Import CSV</summary>
              <form
                onSubmit={async (e) => {
                  const f = form(e).file as File;
                  await save("bulk", { csv: await f.text() });
                }}
              >
                <input type="file" required name="file" accept=".csv" />
                {submit}
              </form>
            </details>
          </>
        )}
        {tab === "Categories" &&
          [{}, ...data.categories].map((c: Row) => (
            <form
              className="row"
              key={c.id || "add"}
              onSubmit={(e) => save("category", { ...form(e), id: c.id })}
            >
              {fields("name name_hi name_mr", c)}
              <button>{c.id ? "Update" : "Add"}</button>
              {c.id && (
                <button
                  type="button"
                  onClick={() =>
                    confirm("Remove category?") &&
                    save("categoryDelete", { id: c.id })
                  }
                >
                  Remove
                </button>
              )}
            </form>
          ))}
        {["Pricing", "Business"].includes(tab) && (
          <form
            onSubmit={(e) => {
              const b = form(e);
              save("settings", {
                ...b,
                ...flags(tab === "Pricing" ? pins : modes, b),
              });
            }}
          >
            <div className="fields">
              {tab === "Pricing" ? (
                <>
                  {fields("rate premium tax", s, "number")}
                  {fields(pins, s, "checkbox")}
                </>
              ) : (
                <>
                  {fields(
                    "owner phone whatsapp email hours address pins taxId offer festival instagram facebook business analytics ownerPhoto gallery",
                    s,
                  )}
                  {fields(
                    "claims about about_hi about_mr privacy terms shipping cancellation returns disclaimer",
                    s,
                    "area",
                  )}
                  {fields(modes, s, "checkbox")}
                </>
              )}
            </div>
            {submit}
          </form>
        )}
        {tab === "Pricing" &&
          a.rates.map((r: Row) => (
            <p key={r.id}>
              {new Date(r.stamp).toLocaleString()} · {money(r.rate)}/g
            </p>
          ))}
        {["Products", "Banners", "Business"].includes(tab) && (
          <label>
            Upload a store image to get its path
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                try {
                  const f = e.target.files?.[0];
                  if (f) prompt("Copy the image path", await upload(f, true));
                } catch (e: any) {
                  say(e.message);
                }
              }}
            />
          </label>
        )}
        {tab === "Banners" && (
          <>
            <form onSubmit={(e) => save("banner", form(e))}>
              {fields("title subtitle title_hi title_mr image")}
              {submit}
            </form>
            {data.banners.map((b: Row) => (
              <button
                key={b.id}
                onClick={() => save("removeBanner", { id: b.id })}
              >
                Remove · {b.data.title}
              </button>
            ))}
            <form onSubmit={(e) => save("promo", form(e))}>
              <label>
                Promotion for subscribers
                <input name="body" required maxLength={140} />
              </label>
              <button>Notify subscribers</button>
            </form>
          </>
        )}
        {tab === "Customers" &&
          a.customers.map((c: Row) => (
            <p key={c.email}>
              {c.name} · {c.email} · {c.phone} {c.subscribed && " · Subscribed"}
            </p>
          ))}
        {tab === "Audit" &&
          a.logs.map((r: Row) => (
            <p key={r.id}>
              {r.created} · {r.uid} · {r.action} · {r.target}
            </p>
          ))}
        {tab === "Reviews" &&
          a.reviews.map((r: Row) => (
            <div key={r.id}>
              {r.rating}/5 · {r.body} · {r.status}{" "}
              {r.photo && <a href={r.photo}>Photo</a>}
              <div className="row">
                {["approved", "rejected"].map((status) => (
                  <button
                    key={status}
                    onClick={() => save("review", { id: r.id, status })}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          ))}
        {tab === "Requests" &&
          a.requests.map((r: Row) => (
            <form
              key={r.id}
              onSubmit={(e) => save("request", { id: r.id, ...form(e) })}
            >
              <b>
                {r.kind} · {r.name} · {r.phone}
              </b>
              <p>{Object.values(r.data).filter(Boolean).join(" · ")}</p>
              {r.data.photo && <a href={r.data.photo}>View reference</a>}
              {fields("status", r)}
              {submit}
            </form>
          ))}
        {tab === "Orders" &&
          orders.map((o) => (
            <form
              key={o.id}
              onSubmit={(e) => {
                const b = form(e);
                if (confirm("Update order to " + b.status + "?"))
                  save("order", { id: o.id, ...b });
              }}
            >
              <b>
                {o.id} · {money(o.total)} · {o.status}
              </b>
              <p>{Object.values(o.address).join(" · ")}</p>
              {o.items.map((i: Row) => (
                <p key={i.id + i.size}>
                  {i.sku} · {i.size} × {i.quantity}
                </p>
              ))}
              {fields("tracking", o)}
              <select name="status">
                {[
                  "Shipped",
                  "Delivered",
                  "Cancelled",
                  ...(owner ? ["Refund pending"] : []),
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {submit}
            </form>
          ))}
      </div>
    </section>
  );
}
