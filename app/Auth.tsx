import { useState, useEffect } from "react";
import {
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  Smartphone,
  UserRound,
} from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { FaApple } from "react-icons/fa";
import { useAJ, Brand, ToolsPanel, Links, form } from "./shared";
export default function Auth() {
  const { t, run, data, busy, lang, say } = useAJ();
  const [slide, show] = useState(0),
    [page, setPage] = useState("login"),
    [visible, reveal] = useState(false),
    [count, tick] = useState(0),
    [phone, setPhone] = useState(""),
    [dev, local] = useState(false);
  useEffect(() => {
    if (location.pathname === "/reset") setPage("reset");
  }, []);
  useEffect(() => {
    if (count) {
      const id = setTimeout(() => tick(count - 1), 1000);
      return () => clearTimeout(id);
    }
  }, [count]);
  const mode = data.user
    ? page === "otp"
      ? "otp"
      : "mobile"
    : page === "otp"
      ? "login"
      : page;
  const login = mode === "login",
    join = mode === "signup",
    mobile = mode === "mobile",
    otp = mode === "otp",
    forgot = mode === "forgot",
    reset = mode === "reset";
  const title = login
    ? t("Welcome back", "फिर से स्वागत है", "पुन्हा स्वागत आहे")
    : join
      ? t("Create account", "खाता बनाएँ", "खाते तयार करा")
      : forgot
        ? t("Forgot password?", "पासवर्ड भूल गए?", "पासवर्ड विसरलात?")
        : reset
          ? t("Reset password", "नया पासवर्ड", "नवीन पासवर्ड")
          : otp
            ? t("Verify your number", "नंबर सत्यापित करें", "क्रमांक सत्यापित करा")
            : t("Your mobile number", "आपका मोबाइल नंबर", "तुमचा मोबाईल क्रमांक");
  function send(body: any) {
    run("sms", { ...body, lang }, (r) => {
      setPage("otp");
      local(r.local);
      setPhone(r.mask);
      tick(30);
    });
  }
  function change(p: string) {
    if (page === "reset") history.replaceState({}, "", "/login");
    say("");
    setPage(p);
    reveal(false);
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    let b = form(e);
    if (mobile) return send(b);
    run(mode, { ...b, lang, token: location.hash.slice(1) }, (r) => {
      if (forgot || reset) {
        change("login");
        say(r.message);
        history.replaceState({}, "", "/");
      }
      if (otp && ["/login", "/reset"].includes(location.pathname))
        location.replace("/");
    });
  }
  return (
    <main className="gate">
      <section className="campaign">
        <picture key={slide}>
          <source
            media="(max-width:720px)"
            srcSet={
              slide ? "/slide" + (slide - 1) + ".webp" : "/silver-small.webp"
            }
          />
          <img
            fetchPriority="high"
            src={slide ? "/slide" + (slide - 1) + ".webp" : "/silver.webp"}
            alt={
              [
                "Silver ghungroo anklets",
                "Engraved silver kada",
                "Lotus anklet",
              ][slide]
            }
          />
        </picture>
        <Brand />
        <div className="motto">
          <div>
            {t("Timeless Silver.", "कालातीत चाँदी।", "कालातीत चांदी.")}
            <br />
            <em>{t("Eternal Elegance.", "शाश्वत सुंदरता।", "शाश्वत सौंदर्य.")}</em>
          </div>
          <div className="dots">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                aria-label={"Slide " + (i + 1)}
                aria-pressed={slide === i}
                onClick={() => show(i)}
              />
            ))}
          </div>
        </div>
      </section>
      <section className="entry">
        <ToolsPanel />
        <div className="auth" key={mode}>
          <div className="jewel">
            <span>✦</span>
          </div>
          <h1>{title}</h1>
          <p>
            {login
              ? t(
                  "Sign in to your Abhishek Jewellers account",
                  "अपने अभिषेक ज्वेलर्स खाते में साइन इन करें",
                  "तुमच्या अभिषेक ज्वेलर्स खात्यात प्रवेश करा",
                )
              : join
                ? t(
                    "Join Abhishek Jewellers",
                    "अभिषेक ज्वेलर्स से जुड़ें",
                    "अभिषेक ज्वेलर्सशी जोडा",
                  )
                : forgot
                  ? t(
                      "Enter your email to receive a reset link.",
                      "लिंक के लिए ईमेल डालें।",
                      "लिंकसाठी ईमेल टाका.",
                    )
                  : reset
                    ? t(
                        "Choose a new password.",
                        "नया पासवर्ड चुनें।",
                        "नवीन पासवर्ड निवडा.",
                      )
                    : mobile
                      ? t(
                          "We’ll send a six-digit code by SMS.",
                          "हम SMS से छह अंकों का कोड भेजेंगे।",
                          "आम्ही SMS ने सहा अंकी कोड पाठवू.",
                        )
                      : t(
                          "Enter the code sent to ",
                          "कोड दर्ज करें • ",
                          "कोड टाका • ",
                        ) + phone}
          </p>
          {(login || join) && (
            <>
              <div className="social">
                {["Google", "Apple"].map((p, i) => (
                  <a
                    key={p}
                    href={"/api/oauth/" + p.toLowerCase()}
                    aria-label={"Continue with " + p}
                  >
                    {i ? <FaApple /> : <FcGoogle />}
                    {p}
                  </a>
                ))}
              </div>
              <div className="divider">
                {t(
                  "or continue with email",
                  "या ईमेल से जारी रखें",
                  "किंवा ईमेल वापरा",
                )}
              </div>
            </>
          )}
          <form onSubmit={submit}>
            {(login || join || forgot) && (
              <label>
                {t("Email address", "ईमेल पता", "ईमेल पत्ता")}
                <span className="input">
                  <Mail />
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder={t("Enter your email", "ईमेल डालें", "ईमेल टाका")}
                  />
                </span>
              </label>
            )}
            {(login || join || reset) && (
              <label>
                {t("Password", "पासवर्ड", "पासवर्ड")}
                <span className="input">
                  <LockKeyhole />
                  <input
                    name="password"
                    type={visible ? "text" : "password"}
                    required
                    maxLength={128}
                    minLength={login ? 1 : 10}
                    autoComplete={login ? "current-password" : "new-password"}
                    placeholder={
                      login
                        ? t("Enter your password", "पासवर्ड डालें", "पासवर्ड टाका")
                        : t(
                            "At least 10 characters",
                            "कम से कम 10 अक्षर",
                            "किमान 10 अक्षरे",
                          )
                    }
                  />
                  <button
                    aria-label={visible ? "Hide password" : "Show password"}
                    type="button"
                    onClick={() => reveal(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </span>
              </label>
            )}
            {login && (
              <div className="remember">
                <label>
                  <input name="remember" type="checkbox" />
                  {t("Remember me", "मुझे याद रखें", "मला लक्षात ठेवा")}
                </label>
                <button type="button" onClick={() => change("forgot")}>
                  {t("Forgot password?", "पासवर्ड भूल गए?", "पासवर्ड विसरलात?")}
                </button>
              </div>
            )}
            {mobile && (
              <>
                <label>
                  {t("Full name", "पूरा नाम", "पूर्ण नाव")}
                  <span className="input">
                    <UserRound />
                    <input
                      required
                      name="name"
                      autoComplete="name"
                      defaultValue={data.user.name}
                    />
                  </span>
                </label>
                <label>
                  {t("Mobile number", "मोबाइल नंबर", "मोबाईल क्रमांक")}
                  <span className="input">
                    <Smartphone />
                    <input
                      type="tel"
                      name="phone"
                      readOnly={!!data.user.phone}
                      defaultValue={data.user.phone || "+91"}
                      autoComplete="tel"
                      required
                    />
                  </span>
                </label>
              </>
            )}
            {otp && (
              <>
                <input
                  className="otp"
                  aria-label="OTP"
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  autoFocus
                  required
                />
                {dev && (
                  <small>
                    Local development only · Code saved in .local/outbox.log
                  </small>
                )}
                <button
                  disabled={count > 0}
                  type="button"
                  onClick={() => send({})}
                >
                  {t("Resend code", "फिर भेजें", "पुन्हा पाठवा")}{" "}
                  {count ? count + "s" : ""}
                </button>
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "…"
                : login
                  ? t("Sign in", "साइन इन करें", "प्रवेश करा")
                  : forgot
                    ? t("Send reset link", "लिंक भेजें", "लिंक पाठवा")
                    : mobile
                      ? t("Send OTP", "OTP भेजें", "OTP पाठवा")
                      : otp
                        ? t("Verify & continue", "सत्यापित करें", "पुढे जा")
                        : title}
              <ArrowRight />
            </button>
          </form>
          <div className="switch">
            {login
              ? t(
                  "New to Abhishek Jewellers?",
                  "पहली बार यहाँ आए हैं?",
                  "नवीन आहात?",
                )
              : join
                ? t("Already have an account?", "पहले से खाता है?", "आधीच खाते आहे?")
                : ""}{" "}
            <button
              onClick={() => {
                if (data.user) run("logout", {}, () => change("login"));
                else change(login ? "signup" : "login");
              }}
            >
              {login
                ? t("Create account", "खाता बनाएँ", "खाते तयार करा")
                : t("Back to sign in", "साइन इन पर लौटें", "प्रवेशावर परत जा")}
            </button>
          </div>
        </div>
        <Links />
      </section>
    </main>
  );
}
