import type {
  DetectedLanguage,
  MultilingualNormalizationResult,
  RegionalFoodMatch,
} from "@twiggy/contracts";

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const HINGLISH_MARKERS_RE =
  /\b(mujhe|mujhko|chahiye|chahie|mangwa|mangwana|bhejo|bhej\s+do|khana|khaana|bina|teekha|tikha|masaledar|chatpata|meetha|mithai|shakahari|rupaye|rupee|tak|ke\s+andar|se\s+kam|aadhe\s+ghante|do\s+kar\s+do|hata\s+do|kahan\s+pahuncha|haan|nahi|yaar|bhai|mera|meri|kuch|accha|bahut|kam|dedh\s+sau|dhai\s+sau|teen\s+sau|char\s+sau|paanch\s+sau|do\s+sau|ek\s+hazaar|moongfali|mungfali|shengdana|kaju|badam|doodh|dahi|anda|jhinga|machli|pyaaz|lehsun|bhel|golgappe|puchka|pav\s+bhaji|vada\s+pav|chole\s+bhature|rajma\s+chawal)\b/i;

/**
 * Devanagari Hindi -> canonical English-compatible phrase bridge.
 * Ordered longest-first so compound phrases translate cleanly before single words.
 */
const DEVANAGARI_PHRASE_MAP: ReadonlyArray<readonly [string, string]> = [
  ["मूंगफली के बिना", "without peanut"],
  ["बिना मूंगफली", "without peanut"],
  ["मूंगफली नहीं", "no peanut"],
  ["मूंगफली से एलर्जी", "allergic to peanut"],
  ["काजू के बिना", "without cashew"],
  ["बिना काजू", "without cashew"],
  ["दूध के बिना", "without dairy"],
  ["बिना दूध", "without dairy"],
  ["दही के बिना", "without dairy"],
  ["बिना अंडा", "without egg"],
  ["अंडा नहीं", "no egg"],
  ["सोया के बिना", "without soy"],
  ["बिना सोया", "without soy"],
  ["झींगा के बिना", "without shellfish"],
  ["आधे घंटे में", "in 30 minutes"],
  ["आधे घंटे", "in 30 minutes"],
  ["के अंदर", "under"],
  ["से कम", "under"],
  ["तक", "max"],
  ["रुपये", "rupees"],
  ["रुपए", "rupees"],
  ["मिनट में", "minutes"],
  ["मिनट", "minutes"],
  ["बहुत तीखा", "extra spicy"],
  ["कम तीखा", "less spicy"],
  ["तीखा", "spicy"],
  ["चटपटा", "spicy"],
  ["हल्का", "mild"],
  ["शाकाहारी", "vegetarian"],
  ["जैन खाना", "jain food"],
  ["जैन", "jain"],
  ["पनीर बिरयानी", "paneer biryani"],
  ["चिकन बिरयानी", "chicken biryani"],
  ["बिरयानी", "biryani"],
  ["मसाला डोसा", "masala dosa"],
  ["डोसा", "dosa"],
  ["इडली", "idli"],
  ["पनीर", "paneer"],
  ["दाल", "dal"],
  ["मीठा", "dessert"],
  ["मिठाई", "dessert"],
  ["गुलाब जामुन", "gulab jamun"],
  ["चाट", "chaat"],
  ["समोसा", "samosa"],
  ["दो कर दो", "make it two"],
  ["मेरा ऑर्डर ट्रैक करो", "track my order"],
  ["ऑर्डर ट्रैक", "track order"],
  ["ऑर्डर कैंसिल", "cancel order"],
  ["हाँ ऑर्डर कर दो", "yes confirm order"],
  ["ऑर्डर कर दो", "confirm order"],
  ["ऑर्डर", "order"],
  ["बेंगलुरु", "Bengaluru"],
  ["हैदराबाद", "Hyderabad"],
  ["मुंबई", "Mumbai"],
  ["दिल्ली", "Delhi"],
  ["पुणे", "Pune"],
  ["चेन्नई", "Chennai"],
  ["खाना", "food"],
  ["चाहिए", "please"],
  ["मुझे", "I want"],
  ["डेढ़ सौ", "150"],
  ["ढाई सौ", "250"],
  ["तीन सौ", "300"],
  ["चार सौ", "400"],
  ["पांच सौ", "500"],
  ["पाँच सौ", "500"],
  ["दो सौ", "200"],
  ["एक हज़ार", "1000"],
  ["एक हजार", "1000"],
];

/**
 * Spoken Hindi / Hinglish Indian currency expressions mapped to integer INR amounts.
 */
export const INDIAN_CURRENCY_WORD_MAP: ReadonlyArray<{
  re: RegExp;
  amountInr: number;
  label: string;
}> = [
  { re: /\b(?:sawa\s+sau)\b/gi, amountInr: 125, label: "sawa sau (₹125)" },
  { re: /\b(?:dedh\s+sau|derh\s+sau)\b/gi, amountInr: 150, label: "dedh sau (₹150)" },
  { re: /\b(?:dhai\s+sau|adhai\s+sau)\b/gi, amountInr: 250, label: "dhai sau (₹250)" },
  {
    re: /\b(?:sadhe\s+teen\s+sau|saade\s+teen\s+sau)\b/gi,
    amountInr: 350,
    label: "sadhe teen sau (₹350)",
  },
  {
    re: /\b(?:sadhe\s+char\s+sau|saade\s+char\s+sau)\b/gi,
    amountInr: 450,
    label: "sadhe char sau (₹450)",
  },
  { re: /\b(?:do\s+sau)\b/gi, amountInr: 200, label: "do sau (₹200)" },
  { re: /\b(?:teen\s+sau)\b/gi, amountInr: 300, label: "teen sau (₹300)" },
  { re: /\b(?:char\s+sau|chaar\s+sau)\b/gi, amountInr: 400, label: "char sau (₹400)" },
  { re: /\b(?:paanch\s+sau|panch\s+sau)\b/gi, amountInr: 500, label: "paanch sau (₹500)" },
  { re: /\b(?:chhe\s+sau|che\s+sau)\b/gi, amountInr: 600, label: "chhe sau (₹600)" },
  { re: /\b(?:saat\s+sau)\b/gi, amountInr: 700, label: "saat sau (₹700)" },
  { re: /\b(?:aath\s+sau)\b/gi, amountInr: 800, label: "aath sau (₹800)" },
  { re: /\b(?:nau\s+sau)\b/gi, amountInr: 900, label: "nau sau (₹900)" },
  { re: /\b(?:ek\s+hazaar|ek\s+hazar|1k)\b/gi, amountInr: 1000, label: "ek hazaar (₹1,000)" },
  { re: /\b(?:do\s+hazaar|do\s+hazar|2k)\b/gi, amountInr: 2000, label: "do hazaar (₹2,000)" },
  { re: /\b(?:ek\s+sau|sau\s+rupaye)\b/gi, amountInr: 100, label: "ek sau (₹100)" },
];

/**
 * Regional Indian food terminology mapped cleanly to canonical dish & dataset cuisine names.
 */
export const REGIONAL_FOOD_GLOSSARY: ReadonlyArray<{
  re: RegExp;
  canonicalDish: string;
  inferredCuisine: string;
}> = [
  // Street Food
  {
    re: /\b(golgappe|gol\s+gappe|puchka|phuchka|pani\s+puri)\b/i,
    canonicalDish: "chaat",
    inferredCuisine: "Street Food",
  },
  {
    re: /\b(pav\s+bhaji|vada\s+pav|bhel\s+puri|sev\s+puri|dahi\s+puri|ragda\s+pattice|aloo\s+tikki|kachori)\b/i,
    canonicalDish: "chaat",
    inferredCuisine: "Street Food",
  },
  // South Indian
  {
    re: /\b(mysore\s+dosa|rava\s+dosa|ghee\s+roast|set\s+dosa|pesarattu|uttapam|medu\s+vada|idli\s+sambar|pongal|appam|bisi\s+bele\s+bath|tiffin)\b/i,
    canonicalDish: "dosa",
    inferredCuisine: "South Indian",
  },
  // North Indian
  {
    re: /\b(chole\s+bhature|rajma\s+chawal|dal\s+makhani|dal\s+tadka|kadhai\s+paneer|shahi\s+paneer|palak\s+paneer|paneer\s+butter\s+masala|butter\s+naan|lachha\s+paratha|aloo\s+paratha)\b/i,
    canonicalDish: "paneer",
    inferredCuisine: "North Indian",
  },
  // Biryani
  {
    re: /\b(hyderabadi\s+biryani|dum\s+biryani|lucknowi\s+biryani|awadhi\s+biryani|tahari|tehri)\b/i,
    canonicalDish: "biryani",
    inferredCuisine: "Biryani",
  },
  // Desserts
  {
    re: /\b(mithai|meetha|rasmalai|rasgulla|jalebi|gajar\s+halwa|kulfi|payasam|kheer|mysore\s+pak|ladoo|laddu)\b/i,
    canonicalDish: "dessert",
    inferredCuisine: "Desserts",
  },
  // Chinese / Indo-Chinese
  {
    re: /\b(gobi\s+manchurian|veg\s+manchurian|hakka\s+noodles|schezwan\s+noodles|chilli\s+paneer|momos|spring\s+roll)\b/i,
    canonicalDish: "noodles",
    inferredCuisine: "Chinese",
  },
  // Seafood
  {
    re: /\b(jhinga|surmai|pomfret|malabar\s+fish|machli|fish\s+fry|prawn\s+curry)\b/i,
    canonicalDish: "curry",
    inferredCuisine: "Seafood",
  },
  // Healthy
  {
    re: /\b(khichdi|daliya|millet\s+bowl|sprout\s+salad|sattvic\s+bowl)\b/i,
    canonicalDish: "salad",
    inferredCuisine: "Healthy",
  },
];

/**
 * Detects whether an utterance is English (`en`), Devanagari Hindi (`hi`), or Hinglish (`hinglish`).
 */
export function detectInputLanguage(text: string): {
  language: DetectedLanguage;
  hasDevanagariScript: boolean;
} {
  const hasDevanagariScript = DEVANAGARI_RE.test(text);
  if (hasDevanagariScript) {
    return { language: "hi", hasDevanagariScript: true };
  }
  if (HINGLISH_MARKERS_RE.test(text)) {
    return { language: "hinglish", hasDevanagariScript: false };
  }
  return { language: "en", hasDevanagariScript: false };
}

/**
 * Converts Devanagari numerals (०-९) to ASCII digits (0-9).
 */
export function convertDevanagariDigits(text: string): string {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Parses Indian currency expressions from English, Hindi, or Hinglish text
 * (e.g. "₹300", "Rs. 250/-", "dedh sau rupaye", "dhai sau tak", "teen sau ke andar", "1k").
 */
export function parseIndianCurrencyExpressions(
  text: string,
): Array<{ raw: string; amountInr: number }> {
  const converted = convertDevanagariDigits(text);
  const found: Array<{ raw: string; amountInr: number }> = [];
  const seen = new Set<string>();

  // 1. Spoken Hindi/Hinglish currency words ("dedh sau", "dhai sau", "paanch sau", "ek hazaar")
  for (const entry of INDIAN_CURRENCY_WORD_MAP) {
    for (const match of converted.matchAll(entry.re)) {
      const raw = match[0];
      const key = `${raw.toLowerCase()}:${entry.amountInr}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push({ raw, amountInr: entry.amountInr });
      }
    }
  }

  // 2. Explicit Indian rupee formats: ₹300, Rs. 350, Rs 200/-, INR 500, 300/-, 300 rupaye
  const numericCurrencyRe =
    /(?:₹\s*(\d{2,5}(?:,\d{3})*)|(?:rs\.?|inr)\s*(\d{2,5}(?:,\d{3})*)(?:\/-)?|(\d{2,5}(?:,\d{3})*)\s*(?:\/-|rupees?|rupaye|rs\.?|रुपये|रुपए))/gi;
  for (const match of converted.matchAll(numericCurrencyRe)) {
    const rawNum = (match[1] ?? match[2] ?? match[3] ?? "").replace(/,/g, "");
    const amountInr = Number(rawNum);
    if (Number.isFinite(amountInr) && amountInr > 0) {
      const raw = match[0].trim();
      const key = `${raw.toLowerCase()}:${amountInr}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push({ raw, amountInr });
      }
    }
  }

  return found;
}

/**
 * Step 10.3 — Normalizes English, Hindi (Devanagari), Hinglish, Indian currency expressions,
 * Hinglish time expressions, and regional food terminology into a canonical English-ready
 * string for downstream intent interpretation & constraint extraction while preserving
 * strict safety invariants.
 */
export function normalizeMultilingualFoodQuery(
  originalText: string,
): MultilingualNormalizationResult {
  const { language, hasDevanagariScript } = detectInputLanguage(originalText);
  const appliedRules: string[] = [];

  let normalized = convertDevanagariDigits(originalText.trim());
  if (normalized !== originalText.trim()) {
    appliedRules.push("devanagari_digits_to_ascii");
  }

  // 1. Translate Devanagari Hindi phrases to canonical English equivalents
  if (hasDevanagariScript) {
    for (const [hi, en] of DEVANAGARI_PHRASE_MAP) {
      if (normalized.includes(hi)) {
        normalized = normalized.split(hi).join(` ${en} `);
        appliedRules.push(`hi_phrase:${hi}->${en}`);
      }
    }
  }

  // 2. Normalize Indian spoken currency words ("dedh sau" -> "150", "dhai sau" -> "250")
  const currencyExpressionsParsed = parseIndianCurrencyExpressions(normalized);
  for (const entry of INDIAN_CURRENCY_WORD_MAP) {
    if (entry.re.test(normalized)) {
      normalized = normalized.replace(entry.re, String(entry.amountInr));
      appliedRules.push(`currency_word:${entry.label}`);
    }
  }

  // 3. Normalize trailing Indian /- currency suffix ("300/-" -> "₹300") and postposition budget ("300 under" / "300 ke andar" -> "under ₹300")
  normalized = normalized.replace(/\b(\d{2,5})\/-/g, "₹$1");
  normalized = normalized.replace(
    /(?:₹|rs\.?|inr)?\s*(\d{2,5})\s*(?:rupees?|rupaye|rs\.?)?\s*(?:ke\s+andar|se\s+kam|ke\s+niche|tak|under)\b/gi,
    (_m, amt: string) => {
      appliedRules.push(`indian_budget_postposition:${amt}`);
      return ` under ₹${amt}`;
    },
  );

  // 4. Normalize Hinglish time expressions
  const hinglishTimeRules: ReadonlyArray<readonly [RegExp, string, string]> = [
    [
      /\b(?:aadhe\s+ghante(?:\s+mein)?|adha\s+ghanta)\b/gi,
      "in 30 minutes",
      "time:aadhe_ghante->30m",
    ],
    [/\b(?:pauna\s+ghanta|paune\s+ghante)\b/gi, "in 45 minutes", "time:pauna_ghanta->45m"],
    [/\b(?:ek\s+ghante(?:\s+mein)?)\b/gi, "in 60 minutes", "time:ek_ghante->60m"],
    [/\b(?:pandra\s+min(?:ute|s)?)\b/gi, "in 15 minutes", "time:pandra_min->15m"],
    [/\b(?:bees\s+min(?:ute|s)?)\b/gi, "in 20 minutes", "time:bees_min->20m"],
    [/\b(?:pachis\s+min(?:ute|s)?)\b/gi, "in 25 minutes", "time:pachis_min->25m"],
    [/\b(?:tees\s+min(?:ute|s)?)\b/gi, "in 30 minutes", "time:tees_min->30m"],
    [
      /\b(\d{1,3})\s*(?:min|mins|minutes)\s*(?:mein|me|ke\s+andar)\b/gi,
      "in $1 minutes",
      "time:N_min_mein",
    ],
  ];
  for (const [re, repl, tag] of hinglishTimeRules) {
    if (re.test(normalized)) {
      normalized = normalized.replace(re, repl);
      appliedRules.push(tag);
    }
  }

  // 5. Normalize Hinglish dietary, spice & allergen postpositions ("moongfali nahi" -> "no peanut")
  const hinglishSafetyRules: ReadonlyArray<readonly [RegExp, string, string]> = [
    [
      /\b(?:moongfali|mungfali|shengdana)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi,
      "no peanut",
      "allergen:moongfali_nahi",
    ],
    [
      /\b(?:kaju|badam|pista)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi,
      "no tree nut",
      "allergen:kaju_nahi",
    ],
    [
      /\b(?:doodh|dahi|paneer)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi,
      "no dairy",
      "allergen:doodh_nahi",
    ],
    [/\b(?:anda|egg)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi, "no egg", "allergen:anda_nahi"],
    [/\b(?:soya|soy)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi, "no soy", "allergen:soya_nahi"],
    [
      /\b(?:jhinga|prawns?)\s+(?:nahi|mat\s+dalna|ke\s+bina)\b/gi,
      "no shellfish",
      "allergen:jhinga_nahi",
    ],
    [/\b(?:shuddh\s+shakahari|shakahari)\b/gi, "vegetarian", "diet:shakahari"],
    [/\b(?:bahut\s+teekha|zyada\s+teekha)\b/gi, "extra spicy", "spice:bahut_teekha"],
    [/\b(?:kam\s+teekha|halka\s+masala)\b/gi, "less spicy", "spice:kam_teekha"],
    [/\b(?:teekha|tikha|chatpata|masaledar)\b/gi, "spicy", "spice:teekha"],
  ];
  for (const [re, repl, tag] of hinglishSafetyRules) {
    if (re.test(normalized)) {
      normalized = normalized.replace(re, repl);
      appliedRules.push(tag);
    }
  }

  // 6. Match regional Indian food terminology without altering original user wording
  const regionalFoodMatches: RegionalFoodMatch[] = [];
  for (const entry of REGIONAL_FOOD_GLOSSARY) {
    const m = normalized.match(entry.re);
    if (m?.[0]) {
      regionalFoodMatches.push({
        matchedTerm: m[0],
        canonicalDish: entry.canonicalDish,
        inferredCuisine: entry.inferredCuisine,
      });
      appliedRules.push(
        `regional:${m[0].toLowerCase()}->${entry.inferredCuisine}/${entry.canonicalDish}`,
      );
    }
  }

  normalized = normalized.replace(/\s+/g, " ").trim();

  return {
    originalText,
    normalizedText: normalized,
    detectedLanguage: language,
    hasDevanagariScript,
    currencyExpressionsParsed,
    regionalFoodMatches,
    appliedRules,
  };
}
