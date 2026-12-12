import { useState, useEffect } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, money, Row, useAJ, form } from "./shared";
import { disclaimer } from "./Public";
import { useLabels } from "./Catalogue";
const ist = (stamp: string) =>
  new Date(stamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
export function useFeed() {
  const { data, reload } = useAJ();
  const [tick, set] = useState(data.market);
  useEffect(() => {
    let closed = false,
      ws: WebSocket,
      timer: any,
      backoff = 1000,
      stamp = "",
      last = 0;
    function receive(d: Row) {
      if (closed || !d) return;
      set(d);
      if (
        data.settings.auto &&
        d.stamp !== stamp &&
        Date.now() - last > 10000
      ) {
        last = Date.now();
        stamp = d.stamp;
        void reload();
      }
    }
    function connect() {
      ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/feed");
      ws.onopen = () => {
        backoff = 1000;
      };
      ws.onmessage = (e) => receive(JSON.parse(e.data));
      ws.onclose = () => {
        if (!closed) {
          timer = setTimeout(connect, backoff);
          backoff = Math.min(backoff * 2, 30000);
        }
      };
    }
    connect();
    const interval = setInterval(() => {
      api("market")
        .then(receive)
        .catch(() => set((d: Row) => (d ? { ...d, quality: "Stale" } : null)));
    }, 15000);
    return () => {
      closed = true;
      ws.close();
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [data.settings.auto]);
  return tick;
}
export function Ticker({ d }: { d: Row }) {
  const { t } = useAJ(),
    diff = d?.price - d?.previous;
  const label =
    d?.quality === "Live"
      ? t("Live", "लाइव", "थेट")
      : d?.quality === "Closed"
        ? t("Closed", "बंद", "बंद")
        : d?.quality === "Delayed"
          ? t("Delayed", "विलंबित", "विलंबित")
          : t("Stale", "पुराना भाव", "जुना दर");
  return (
    <a href="/#market" className="ticker">
      <b>● MCX {t("Silver", "चाँदी", "चांदी")}</b>
      {d ? (
        <>
          <span>{label}</span>
          <span>
            {money(d.price)}/kg · {money(d.price / 1000)}/g
          </span>
          <strong key={d.price} className={diff < 0 ? "down" : "up"}>
            {diff < 0 ? "▼" : "▲"} {money(diff)} (
            {((100 * diff) / d.previous).toFixed(2)}%)
          </strong>
          <span>{ist(d.stamp)} IST</span>
        </>
      ) : (
        t(
          "Market data unavailable",
          "बाजार का भाव उपलब्ध नहीं",
          "बाजार भाव उपलब्ध नाही",
        )
      )}
    </a>
  );
}
export default function Market({ d }: { d: Row }) {
  const { data, t, lang, run, say } = useAJ(),
    s = data.settings,
    l = useLabels();
  const [days, select] = useState(1),
    [history, set] = useState<Row[]>([]),
    [weight, input] = useState(10);
  useEffect(() => {
    let live = true;
    api("history/" + days)
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [days, d?.stamp]);
  return (
    <div className="block" id="market">
      <h2>{l.market}</h2>
      <div className="split">
        <div className="stack">
          {d && (
            <>
              <strong>
                {d.contract} · {d.expiry} · {d.status} · {d.quality}
              </strong>
              <small>{ist(d.stamp)} IST</small>
              <div className="row">
                {[1, 10, 100, 1000].map((g) => (
                  <span key={g}>
                    {g} g · {money((d.price * g) / 1000)}
                  </span>
                ))}
              </div>
              <div className="row">
                {["open", "high", "low", "previous"].map((k, i) => (
                  <span key={k}>
                    {
                      [
                        t("Open", "खुला", "सुरुवात"),
                        t("High", "उच्च", "उच्च"),
                        t("Low", "निम्न", "कमी"),
                        t("Previous close", "पिछला बंद", "मागील बंद"),
                      ][i]
                    }{" "}
                    {money(d[k])}
                  </span>
                ))}
              </div>
            </>
          )}
          <div className="row">
            {[1, 7, 30, 90, 180, 365, 1825].map((n, i) => (
              <button
                className={days === n ? "active" : ""}
                key={n}
                onClick={() => select(n)}
              >
                {["1D", "1W", "1M", "3M", "6M", "1Y", "5Y"][i]}
              </button>
            ))}
          </div>
          {history.length > 1 ? (
            <ResponsiveContainer width="100%" height={245}>
              <AreaChart data={history}>
                <XAxis dataKey="stamp" tickFormatter={ist} hide />
                <YAxis domain={["auto", "auto"]} width={74} />
                <Tooltip labelFormatter={(v) => ist(String(v))} />
                <Area
                  dataKey="price"
                  stroke="#99783a"
                  fill="#c6a96b33"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p>
              {t(
                "No verified history for this period.",
                "इस अवधि के प्रमाणित भाव उपलब्ध नहीं।",
                "या कालावधीचे दर उपलब्ध नाहीत.",
              )}
            </p>
          )}
        </div>
        <div className="stack">
          <h3>
            {t("Store retail rate", "खुदरा भाव", "किरकोळ दर")} ·{" "}
            {s.rate ? money(s.rate) + "/g" : "—"}
          </h3>
          <label>
            {t("Silver weight", "चाँदी का वजन", "चांदीचे वजन")} (g)
            <input
              type="number"
              value={weight}
              min="0"
              step=".01"
              onChange={(e) => input(Math.max(0, +e.target.value))}
            />
          </label>
          <strong>
            {s.rate
              ? money(weight * s.rate)
              : t("Ask us for today’s rate", "आज का भाव पूछें", "आजचा दर विचारा")}
          </strong>
          <form
            onSubmit={(e) => run("alert", form(e), () => say(l.alerts + " ✓"))}
          >
            <label>
              {t(
                "Notify me below",
                "इससे कम होने पर सूचित करें",
                "यापेक्षा कमी झाल्यास कळवा",
              )}{" "}
              (MCX ₹/kg)
              <input type="number" name="below" min="1" required />
            </label>
            <button className="secondary">{l.alerts} +</button>
          </form>
          <small>{s.disclaimer || disclaimer(lang)}</small>
        </div>
      </div>
    </div>
  );
}
