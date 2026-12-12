"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { FaWhatsapp } from "react-icons/fa";
import { X } from "lucide-react";
import { api, Context, Row, wa, languages } from "./shared";
import { translate } from "./messages";
import Auth from "./Auth";
const Store = dynamic(() => import("./Store"));
const Public = dynamic(() => import("./Public"));
export default function Experience() {
  const [data, set] = useState<Row>({}),
    [dark, theme] = useState(false),
    [lang, language] = useState("en"),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  function setLang(l: string) {
    if (languages[l]) {
      language(l);
      localStorage.language = l;
      document.documentElement.lang = l;
      if (data.verified)
        api("language", { lang: l }).catch((e) => say(e.message));
    }
  }
  function toggle() {
    theme(!dark);
    localStorage.theme = dark ? "light" : "dark";
  }
  async function reload() {
    let state = await api("state");
    set(state);
    if (state.user?.lang && state.verified) {
      language(state.user.lang);
      document.documentElement.lang = localStorage.language = state.user.lang;
    }
  }
  useEffect(() => {
    setLang(localStorage.language || "en");
    theme(localStorage.theme === "dark");
    reload().catch((e) => say(e.message));
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (location.search.includes("authError"))
      say("Sign-in is unavailable. Check the provider settings or use email.");
  }, []);
  async function run(path: string, body: Row = {}, cb?: (r: any) => void) {
    if (busy) return;
    wait(true);
    say("");
    try {
      let result = await api(path, body);
      await reload();
      cb?.(result);
      return result;
    } catch (e: any) {
      say(e.message);
      if (e.message === "Sign in again.") await reload();
    } finally {
      wait(false);
    }
  }
  const s = data.settings || {},
    path = typeof window !== "undefined" ? location.pathname : "";
  return (
    <Context.Provider
      value={{
        data,
        dark,
        lang,
        notice,
        busy,
        setLang,
        toggle,
        say,
        run,
        reload,
      }}
    >
      <div className={dark ? "app dark" : "app"}>
        {!data.settings && !notice ? (
          <div className="loading" aria-label="Loading">
            <img src="/aj.svg" alt="AJ" />
          </div>
        ) : data.settings &&
          ([
            "/contact",
            "/privacy",
            "/terms",
            "/shipping",
            "/returns",
            "/cancellation",
            "/disclaimer",
          ].includes(path) ||
            (s.landing && path === "/" && !data.user)) ? (
          <Public />
        ) : data.verified ? (
          <Store />
        ) : (
          <Auth />
        )}
        {notice && (
          <div role="alert" className="toast">
            {translate(notice, lang)}
            <button aria-label="Close" onClick={() => say("")}>
              <X />
            </button>
          </div>
        )}
        <a
          className="wa"
          aria-label="WhatsApp"
          href={wa("", s.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FaWhatsapp />
        </a>
      </div>
    </Context.Provider>
  );
}
