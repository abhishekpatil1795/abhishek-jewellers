const messages: Record<string, string[]> = {
  "Enter a 10-digit Indian mobile number or include your country code.": [
    "भारत का 10 अंकों वाला मोबाइल नंबर या अपने देश के कोड के साथ नंबर डालें।",
    "भारतातील १० अंकी मोबाईल क्रमांक किंवा देशाच्या कोडसह क्रमांक टाका.",
  ],
  "SMS verification is not configured.": [
    "SMS सत्यापन उपलब्ध नहीं है।",
    "SMS पडताळणी उपलब्ध नाही.",
  ],
  "Please wait before trying again.": [
    "फिर से प्रयास करने से पहले प्रतीक्षा करें।",
    "पुन्हा प्रयत्न करण्यापूर्वी थांबा.",
  ],
  "Incorrect email or password.": [
    "ईमेल या पासवर्ड गलत है।",
    "ईमेल किंवा पासवर्ड चुकीचा आहे.",
  ],
  "This email is registered. Please sign in.": [
    "ईमेल पंजीकृत है। साइन इन करें।",
    "ईमेल नोंदणीकृत आहे. प्रवेश करा.",
  ],
  "Incorrect or expired code.": [
    "गलत या समाप्त कोड।",
    "कोड चुकीचा आहे किंवा मुदत संपली.",
  ],
  "This link is invalid or expired.": [
    "लिंक गलत है या समय समाप्त हो गया।",
    "लिंक चुकीची आहे किंवा मुदत संपली.",
  ],
  "If an email account exists, a reset link has been sent.": [
    "यदि खाता है, तो ईमेल पर लिंक भेजा गया है।",
    "खाते असल्यास ईमेलवर लिंक पाठवली आहे.",
  ],
  "Password updated. Please sign in.": [
    "पासवर्ड बदल गया। साइन इन करें।",
    "पासवर्ड बदलला. पुन्हा प्रवेश करा.",
  ],
  "Code expired. Request a new one.": [
    "कोड का समय समाप्त हुआ। नया कोड लें।",
    "कोडची मुदत संपली. नवीन कोड मिळवा.",
  ],
  "Sign in again.": ["फिर से साइन इन करें।", "पुन्हा प्रवेश करा."],
  "Please sign out and verify again for this action.": [
    "साइन आउट कर फिर से सत्यापित करें।",
    "बाहेर पडून पुन्हा पडताळणी करा.",
  ],
  "Sign-in is unavailable. Check the provider settings or use email.": [
    "यह विकल्प उपलब्ध नहीं है। ईमेल का उपयोग करें।",
    "हा पर्याय उपलब्ध नाही. ईमेल वापरा.",
  ],
  "The SMS could not be sent. Check your number.": [
    "SMS नहीं भेजा जा सका। नंबर जाँचें।",
    "SMS पाठवता आला नाही. क्रमांक तपासा.",
  ],
  "This PIN code is not serviceable.": [
    "इस पिन कोड पर डिलीवरी नहीं है।",
    "या पिन कोडवर वितरण उपलब्ध नाही.",
  ],
  "Quotation expired. Request a new price.": [
    "कोटेशन की अवधि समाप्त हुई। नया मूल्य लें।",
    "दरपत्रकाची मुदत संपली. नवीन दर घ्या.",
  ],
  "Price or bag changed. Request a new quotation.": [
    "मूल्य या बैग बदल गया। नया कोटेशन लें।",
    "किंमत किंवा पिशवी बदलली. नवीन दरपत्रक घ्या.",
  ],
  "Automatic pricing paused. Contact the store.": [
    "स्वचालित कीमत उपलब्ध नहीं है। दुकान से संपर्क करें।",
    "स्वयंचलित दर उपलब्ध नाही. दुकानाशी संपर्क साधा.",
  ],
  "Size or quantity unavailable.": [
    "आकार या मात्रा उपलब्ध नहीं।",
    "आकार किंवा संख्या उपलब्ध नाही.",
  ],
  "Unable to complete this request. Please try again.": [
    "फिर से प्रयास करें।",
    "पुन्हा प्रयत्न करा.",
  ],
  "Check your details.": ["अपनी जानकारी जाँचें।", "तुमची माहिती तपासा."],
  "Back in stock": ["फिर उपलब्ध", "पुन्हा उपलब्ध"],
  Custom: ["विशेष ऑर्डर", "खास ऑर्डर"],
  Appointment: ["मुलाकात", "भेट"],
  Support: ["सहायता", "मदत"],
  New: ["नया", "नवीन"],
  Cancelled: ["रद्द", "रद्द"],
  Pending: ["लंबित", "प्रलंबित"],
  Shipped: ["भेजा गया", "पाठवले"],
  Paid: ["भुगतान हुआ", "पैसे भरले"],
  Delivered: ["वितरित", "वितरित"],
  Refunded: ["धनवापसी हुई", "परतावा मिळाला"],
  "Cancellation requested": ["रद्द करने का अनुरोध", "रद्द करण्याची विनंती"],
  "Refund pending": ["धनवापसी लंबित", "परतावा प्रलंबित"],
  Traditional: ["पारंपरिक", "पारंपरिक"],
  Modern: ["आधुनिक", "आधुनिक"],
  Light: ["हल्का", "हलके"],
  Heavy: ["भारी", "जड"],
};
export function translate(s: string, lang: string) {
  if (!s || lang === "en") return s;
  const i = lang === "hi" ? 0 : 1;
  if (s.startsWith("Check ") && s.includes(". "))
    return messages["Check your details."][i];
  return s
    .split(" · ")
    .map((k) => messages[k]?.[i] || k)
    .join(" · ");
}
