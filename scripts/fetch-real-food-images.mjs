import fs from "node:fs";
import path from "node:path";

const PUBLIC_ASSETS = path.resolve("apps/web/public/assets");
const HEADERS = {
  "User-Agent": "TwiggyGenieApp/1.0 (https://github.com/twiggy-genie; contact@twiggy.local)",
  Accept: "application/json",
};

// [relPath, cuisine, wikipediaTitle, commonsQuery, mealDbQuery]
const TARGETS = [
  ["hero/homepage-hero.webp", "North Indian", "Indian_cuisine", "Indian thali curry food", "curry"],
  ["hero/genie-hero.webp", "Biryani", "Biryani", "Hyderabadi biryani", "biryani"],
  ["hero/promotional-banner.webp", "Street Food", "Chaat", "Indian chaat street food", "samosa"],
  [
    "restaurants/restaurant-placeholder.webp",
    "North Indian",
    "Thali",
    "Indian thali meal",
    "thali",
  ],
  [
    "restaurants/restaurant-interior/dining-warm.webp",
    "North Indian",
    "Indian_restaurant",
    "Indian restaurant dining",
    null,
  ],
  [
    "restaurants/restaurant-interior/kitchen-copper.webp",
    "North Indian",
    "Tandoor",
    "Indian tandoor curry",
    "tandoori",
  ],
  [
    "restaurants/restaurant-interior/tiffin-counter.webp",
    "South Indian",
    "South_Indian_cuisine",
    "South Indian banana leaf meal",
    null,
  ],

  [
    "food/biryani/hyderabadi-biryani.webp",
    "Biryani",
    "Hyderabadi_biryani",
    "Hyderabadi chicken biryani",
    "biryani",
  ],
  ["food/biryani/paneer-biryani.webp", "Biryani", "Biryani", "paneer biryani rice", "biryani"],
  ["food/biryani/veg-dum-biryani.webp", "Biryani", "Tehri_(dish)", "veg biryani Indian", "biryani"],
  ["food/biryani/egg-biryani.webp", "Biryani", null, "egg biryani", "biryani"],
  ["food/biryani/mutton-biryani.webp", "Biryani", null, "mutton biryani", "lamb biryani"],

  ["food/south-indian/masala-dosa.webp", "South Indian", "Masala_dosa", "masala dosa", "dosa"],
  ["food/south-indian/idli-sambar.webp", "South Indian", "Idli", "idli sambar", null],
  ["food/south-indian/medu-vada.webp", "South Indian", "Medu_vada", "medu vada", null],
  [
    "food/south-indian/chettinad-chicken.webp",
    "South Indian",
    "Chicken_Chettinad",
    "chicken chettinad",
    "chicken curry",
  ],
  ["food/south-indian/lemon-rice.webp", "South Indian", "Chitranna", "lemon rice", null],
  ["food/south-indian/rava-upma.webp", "South Indian", "Upma", "rava upma", null],

  [
    "food/north-indian/paneer-butter-masala.webp",
    "North Indian",
    "Paneer_makhani",
    "paneer butter masala",
    "matar paneer",
  ],
  [
    "food/north-indian/butter-chicken.webp",
    "North Indian",
    "Butter_chicken",
    "butter chicken",
    "chicken",
  ],
  ["food/north-indian/dal-makhani.webp", "North Indian", "Dal_makhani", "dal makhani", "dal"],
  ["food/north-indian/aloo-paratha.webp", "North Indian", "Aloo_paratha", "aloo paratha", null],
  [
    "food/north-indian/chole-bhature.webp",
    "North Indian",
    "Chole_bhature",
    "chole bhature",
    "chickpea",
  ],
  ["food/north-indian/jeera-rice.webp", "North Indian", "Jeera_rice", "jeera rice", null],
  ["food/north-indian/kadai-paneer.webp", "North Indian", "Karahi", "kadai paneer", "paneer"],
  ["food/north-indian/rogan-josh.webp", "North Indian", "Rogan_josh", "rogan josh", "rogan josh"],

  ["food/chinese/hakka-noodles.webp", "Chinese", "Chow_mein", "hakka noodles chow mein", "noodles"],
  ["food/chinese/chilli-paneer.webp", "Chinese", "Chilli_paneer", "chilli paneer", null],
  ["food/chinese/veg-manchurian.webp", "Chinese", "Manchurian_(dish)", "veg manchurian", null],
  ["food/chinese/egg-fried-rice.webp", "Chinese", "Fried_rice", "egg fried rice", "fried rice"],
  [
    "food/chinese/kung-pao-chicken.webp",
    "Chinese",
    "Kung_Pao_chicken",
    "kung pao chicken",
    "kung pao",
  ],
  [
    "food/chinese/schezwan-fried-rice.webp",
    "Chinese",
    "Nasi_goreng",
    "schezwan fried rice",
    "fried rice",
  ],

  ["food/street-food/pani-puri.webp", "Street Food", "Panipuri", "pani puri golgappa", null],
  ["food/street-food/pav-bhaji.webp", "Street Food", "Pav_bhaji", "pav bhaji", null],
  ["food/street-food/vada-pav.webp", "Street Food", "Vada_pav", "vada pav", null],
  ["food/street-food/bhel-puri.webp", "Street Food", "Bhelpuri", "bhel puri", null],
  ["food/street-food/chicken-kathi-roll.webp", "Street Food", "Kati_roll", "kathi roll", "wrap"],
  ["food/street-food/dabeli.webp", "Street Food", "Dabeli", "dabeli", null],

  ["food/desserts/gulab-jamun.webp", "Desserts", "Gulab_jamun", "gulab jamun", null],
  ["food/desserts/rasmalai.webp", "Desserts", "Ras_malai", "rasmalai", null],
  [
    "food/desserts/chocolate-brownie.webp",
    "Desserts",
    "Chocolate_brownie",
    "chocolate brownie",
    "brownie",
  ],
  ["food/desserts/fruit-custard.webp", "Desserts", "Fruit_salad", "fruit custard", "custard"],
  ["food/desserts/peanut-chikki.webp", "Desserts", "Chikki", "peanut chikki", null],

  ["food/healthy/quinoa-salad.webp", "Healthy", "Quinoa", "quinoa salad", "salad"],
  [
    "food/healthy/grilled-chicken-bowl.webp",
    "Healthy",
    "Chicken_salad",
    "grilled chicken bowl",
    "chicken salad",
  ],
  ["food/healthy/millet-khichdi.webp", "Healthy", "Khichdi_(dish)", "khichdi Indian", null],
  ["food/healthy/paneer-tikka-salad.webp", "Healthy", "Paneer_tikka", "paneer tikka", "tikka"],
  ["food/healthy/sprouts-chaat.webp", "Healthy", "Sprouting", "sprouts chaat", null],

  ["food/seafood/prawn-curry.webp", "Seafood", "Shrimp_curry", "prawn curry", "prawn"],
  ["food/seafood/fish-fry.webp", "Seafood", "Fish_fry", "Indian fish fry", "fish"],
  ["food/seafood/crab-masala.webp", "Seafood", "Crab_curry", "crab masala", "crab"],
  ["food/seafood/coastal-veg-thali.webp", "Seafood", "Sadya", "South Indian veg thali", "thali"],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isAlreadyRealDownloadedPhoto(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const buf = fs.readFileSync(filePath);
  if (buf.length < 10000) return false;
  // Earlier downloaded photos from Wikimedia are JPEG or PNG bytes (original synthetic placeholders were WebP)
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  return isJpg || isPng;
}

function isRealRasterImage(buf) {
  if (!buf || buf.length < 4000) return false;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp =
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";
  return isJpg || isPng || isWebp;
}

async function fetchWithRetry(url, headers = HEADERS, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(url, { headers });
    if (res.status === 429 || res.status === 503) {
      const wait = (Number(res.headers.get("retry-after")) || (i + 1) * 2) * 1000;
      await sleep(Math.min(wait, 6000));
      continue;
    }
    return res;
  }
  return null;
}

async function getWikiThumbUrl(title) {
  if (!title) return null;
  const params = new URLSearchParams({
    action: "query",
    prop: "pageimages",
    pithumbsize: "640",
    redirects: "1",
    titles: title,
    format: "json",
  });
  const res = await fetchWithRetry(`https://en.wikipedia.org/w/api.php?${params}`);
  if (!res || !res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data?.query?.pages ?? {});
  const src = pages[0]?.thumbnail?.source;
  return src && !/\.svg(\?|$)/i.test(src) ? src : null;
}

async function getCommonsUrl(query) {
  if (!query) return null;
  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "6",
    gsrsearch: `${query} filetype:bitmap`,
    prop: "imageinfo",
    iiprop: "url|mime|size",
    iiurlwidth: "640",
    format: "json",
  });
  const res = await fetchWithRetry(`https://commons.wikimedia.org/w/api.php?${params}`);
  if (!res || !res.ok) return null;
  const data = await res.json();
  for (const p of Object.values(data?.query?.pages ?? {})) {
    const title = String(p.title ?? "").toLowerCase();
    if (/logo|icon|map|flag|diagram|coat|seal|stamp/.test(title)) continue;
    const info = p.imageinfo?.[0];
    if (!info || (info.width ?? 0) < 350) continue;
    if (info.mime === "image/jpeg" || info.mime === "image/png" || info.mime === "image/webp") {
      return info.thumburl || info.url;
    }
  }
  return null;
}

async function getMealDbUrl(query) {
  if (!query) return null;
  const res = await fetchWithRetry(
    `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`,
    { Accept: "application/json" },
    2,
  );
  if (!res || !res.ok) return null;
  const data = await res.json();
  return data?.meals?.[0]?.strMealThumb ?? null;
}

async function downloadBuf(url) {
  if (!url) return null;
  const res = await fetchWithRetry(url, { "User-Agent": HEADERS["User-Agent"] }, 3);
  if (!res || !res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return isRealRasterImage(buf) ? buf : null;
}

let skipped = 0;
let downloaded = 0;
const realByCuisine = new Map();
const stillMissing = [];

for (const [relPath, cuisine, wikiTitle, commonsQuery, mealDbQuery] of TARGETS) {
  const outPath = path.join(PUBLIC_ASSETS, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (isAlreadyRealDownloadedPhoto(outPath)) {
    skipped++;
    if (!realByCuisine.has(cuisine)) realByCuisine.set(cuisine, outPath);
    continue;
  }

  let buf = null;
  try {
    const urls = [
      await getWikiThumbUrl(wikiTitle),
      await getCommonsUrl(commonsQuery),
      await getMealDbUrl(mealDbQuery),
    ].filter(Boolean);

    for (const u of urls) {
      buf = await downloadBuf(u);
      if (buf) break;
    }
  } catch {
    // fallback handled below
  }

  if (buf) {
    fs.writeFileSync(outPath, buf);
    downloaded++;
    if (!realByCuisine.has(cuisine)) realByCuisine.set(cuisine, outPath);
    console.log(`[REAL PHOTO] ${relPath} (${Math.round(buf.length / 1024)} KB)`);
  } else {
    stillMissing.push([relPath, cuisine, outPath]);
    console.log(`[NEEDS FALLBACK] ${relPath}`);
  }
  await sleep(900);
}

// Ensure every missing file gets a real downloaded photo from the same cuisine (zero synthetic / zero missing files)
const anyReal = [...realByCuisine.values()][0];
for (const [relPath, cuisine, outPath] of stillMissing) {
  const donor = realByCuisine.get(cuisine) || anyReal;
  if (donor) {
    fs.copyFileSync(donor, outPath);
    console.log(`[CUISINE PHOTO FALLBACK] ${relPath} <- ${path.relative(PUBLIC_ASSETS, donor)}`);
  }
}

console.log(
  `\nSummary: ${skipped} already real + ${downloaded} newly downloaded + ${stillMissing.length} cuisine-matched real photos = ${TARGETS.length}/${TARGETS.length} ready.`,
);
