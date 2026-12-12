import { createContext, useContext } from "react";
import { Globe, ChevronDown, Moon, Sun } from "lucide-react";
export type Row = Record<string, any>;
export const languages: Row = { en: "English", hi: "हिन्दी", mr: "मराठी" };
export const Context = createContext<any>(null);
export function useAJ() {
  const ctx = useContext(Context);
  const t = (en: string, hi?: string, mr?: string): string =>
    (ctx.lang === "hi" ? hi : ctx.lang === "mr" ? mr : en) || en;
  const local = (r: Row, k: string) => r[k + "_" + ctx.lang] || r[k];
  return { ...ctx, t, local } as {
    t: typeof t;
    local: typeof local;
    data: Row;
    lang: string;
    busy: boolean;
    notice: string;
    run: (
      path: string,
      body?: Row,
      callback?: (res: any) => void,
    ) => Promise<any>;
    reload: () => Promise<void>;
    setLang: (s: string) => void;
    dark: boolean;
    toggle: () => void;
    say: (s: string) => void;
  };
}
export async function api(path: string, body?: Row) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Please try again.");
  return result;
}
export const money = (n: number) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
        minimumFractionDigits: 0,
      }).format(n);
export const form = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};
export function Brand() {
  return (
    <div className="brand">
      <img width="78" height="65" src="/aj.svg" alt="AJ" />
      ABHISHEK JEWELLERS
    </div>
  );
}
export function ToolsPanel() {
  const { lang, setLang, toggle, dark, t } = useAJ();
  return (
    <div className="tools">
      <label>
        <Globe size={18} />
        {languages[lang]}
        <ChevronDown size={15} />
        <select
          aria-label="Language"
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          {Object.keys(languages).map((l) => (
            <option value={l} key={l}>
              {languages[l]}
            </option>
          ))}
        </select>
      </label>
      <i />
      <button
        aria-label={t("Toggle theme", "थीम बदलें", "थीम बदला")}
        onClick={toggle}
      >
        {dark ? <Sun /> : <Moon />}
      </button>
    </div>
  );
}
export function Links() {
  const { t } = useAJ();
  return (
    <nav className="links">
      <a href="/privacy">
        {t("Privacy Policy", "गोपनीयता नीति", "गोपनीयता धोरण")}
      </a>
      <b>•</b>
      <a href="/terms">{t("Terms of Use", "उपयोग की शर्तें", "वापराच्या अटी")}</a>
      <b>•</b>
      <a href="/contact">{t("Contact Us", "संपर्क करें", "संपर्क साधा")}</a>
    </nav>
  );
}
export function wa(msg = "", phone = "919921416666") {
  return (
    "https://wa.me/" +
    phone.replace(/\D/g, "") +
    "?text=" +
    encodeURIComponent(msg)
  );
}
