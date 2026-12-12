import { useAJ, Brand, Links, ToolsPanel, wa } from "./shared";
export function Contact() {
  const { data, t } = useAJ(),
    s = data.settings;
  return (
    <div className="contact">
      <h3>{s.owner}</h3>
      <div className="row">
        <a href={"tel:" + s.phone}>{s.phone}</a>
        <a href={wa("", s.whatsapp)}>WhatsApp</a>
        <a href={"mailto:" + s.email}>{s.email}</a>
      </div>
      {s.hours && <p>{s.hours}</p>}
      {s.address && (
        <>
          <p>{s.address}</p>
          <a
            href={
              "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(s.address)
            }
          >
            {t("Get directions", "दिशा देखें", "दिशा पहा")}
          </a>
        </>
      )}
      <div className="row">
        {s.instagram && <a href={s.instagram}>Instagram</a>}
        {s.facebook && <a href={s.facebook}>Facebook</a>}
        {s.business && <a href={s.business}>Google</a>}
      </div>
    </div>
  );
}
export function disclaimer(l: string) {
  return l === "hi"
    ? "MCX वायदा भाव दुकान की बिक्री दर से अलग है। अंतिम मूल्य वजन, शुद्धता, बनवाई, कर और खुदरा दर पर निर्भर है।"
    : l === "mr"
      ? "MCX वायदा भाव हा दुकानाचा विक्री दर नाही. किंमत वजन, शुद्धता, मजुरी, कर आणि किरकोळ दरावर अवलंबून आहे."
      : "MCX futures and store retail rates are separate. Final jewellery prices may vary with weight, purity, making charges, taxes and the retail rate.";
}
export default function Public() {
  const { t, data, lang } = useAJ(),
    s = data.settings,
    p = location.pathname.slice(1);
  const titles: Record<string, string> = {
    privacy: t("Privacy Policy", "गोपनीयता नीति", "गोपनीयता धोरण"),
    terms: t("Terms of Use", "उपयोग की शर्तें", "वापराच्या अटी"),
    shipping: t("Shipping", "डिलीवरी", "वितरण"),
    returns: t("Returns & exchange", "वापसी और बदलाव", "परतावा आणि बदल"),
    cancellation: t("Cancellation", "रद्द करना", "रद्द करणे"),
    contact: t("Contact us", "संपर्क करें", "संपर्क साधा"),
    disclaimer: t("Silver rates", "चाँदी के भाव", "चांदीचे दर"),
  };
  const defaults: Record<string, string> = {
    privacy: t(
      "We use your email, phone and account information for sign-in, enquiries and order fulfilment. Delivery providers process messages you request. Manage optional notifications or delete your account in Profile. Contact us about access or corrections.",
      "ईमेल और फोन का उपयोग प्रवेश, पूछताछ और ऑर्डर के लिए होता है। प्रोफ़ाइल में सूचनाएँ और खाता प्रबंधित करें।",
      "ईमेल आणि फोनचा वापर प्रवेश, चौकशी आणि ऑर्डरसाठी होतो. प्रोफाइलमध्ये सूचना आणि खाते व्यवस्थापित करा.",
    ),
    terms: t(
      "Please confirm availability, size and the final price before ordering. Sample pieces are illustrative. Contact us for current terms.",
      "ऑर्डर से पहले उपलब्धता, आकार और अंतिम कीमत जाँचें।",
      "ऑर्डरपूर्वी उपलब्धता, आकार आणि अंतिम किंमत तपासा.",
    ),
    disclaimer: disclaimer(lang),
  };
  return (
    <main className="public">
      <div className="mast">
        <Brand />
        <ToolsPanel />
      </div>
      <section>
        <h1>{titles[p] || "Abhishek Jewellers"}</h1>
        <p className="prose">
          {p
            ? s[p] ||
              defaults[p] ||
              (p === "contact"
                ? ""
                : t(
                    "Contact us for current details.",
                    "जानकारी के लिए संपर्क करें।",
                    "माहितीसाठी संपर्क साधा.",
                  ))
            : "Timeless Silver. Eternal Elegance."}
        </p>
        <Contact />
        <a className="primary" href={data.verified ? "/home" : "/login"}>
          {data.verified
            ? t("Home", "होम", "मुख्यपृष्ठ")
            : t("Sign in", "साइन इन", "प्रवेश करा")}
        </a>
        <Links />
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "JewelryStore",
            name: "Abhishek Jewellers",
            email: s.email,
            telephone: s.phone,
            address: s.address || undefined,
            url: location.origin,
          }).replace(/</g, "\\u003c"),
        }}
      />
    </main>
  );
}
