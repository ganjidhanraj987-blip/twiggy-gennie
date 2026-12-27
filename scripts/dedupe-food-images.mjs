import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PUBLIC_ASSETS = path.resolve("apps/web/public/assets");
const HEADERS = {
  "User-Agent": "TwiggyGenieDedupe/1.0 (https://github.com/twiggy-genie; contact@twiggy.local)",
  Accept: "application/json",
};

const ALT_QUERIES = {
  "food/biryani/mutton-biryani.webp": [
    "Kacchi biryani mutton",
    "Awadhi mutton biryani",
    "Lamb biryani Indian",
  ],
  "food/biryani/egg-biryani.webp": ["Egg biryani boiled eggs rice", "Anda biryani Indian"],
  "food/biryani/paneer-biryani.webp": ["Paneer biryani cottage cheese rice", "Subz biryani paneer"],
  "food/biryani/veg-dum-biryani.webp": ["Vegetable biryani basmati", "Veg dum biryani"],
  "food/chinese/schezwan-fried-rice.webp": ["Spicy fried rice red chilli", "Schezwan rice wok"],
  "food/chinese/egg-fried-rice.webp": ["Egg fried rice Chinese wok", "Yangzhou fried rice"],
  "food/seafood/coastal-veg-thali.webp": [
    "Kerala sadya banana leaf meal",
    "South Indian vegetarian thali",
  ],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

function walkWebp(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkWebp(full));
    else if (e.name.endsWith(".webp")) out.push(full);
  }
  return out;
}

async function fetchDistinctImage(queries, existingHashes) {
  for (const q of queries) {
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrnamespace: "6",
      gsrlimit: "10",
      gsrsearch: `${q} filetype:bitmap`,
      prop: "imageinfo",
      iiprop: "url|mime|size",
      iiurlwidth: "640",
      format: "json",
    });
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: HEADERS,
    });
    if (!res.ok) {
      await sleep(1200);
      continue;
    }
    const data = await res.json();
    for (const p of Object.values(data?.query?.pages ?? {})) {
      const title = String(p.title ?? "").toLowerCase();
      if (/logo|icon|map|flag|diagram|coat|seal|stamp/.test(title)) continue;
      const info = p.imageinfo?.[0];
      if (!info || (info.width ?? 0) < 350) continue;
      if (!["image/jpeg", "image/png", "image/webp"].includes(info.mime)) continue;
      const imgRes = await fetch(info.thumburl || info.url, {
        headers: { "User-Agent": HEADERS["User-Agent"] },
      });
      if (!imgRes.ok) continue;
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 6000) continue;
      const h = crypto.createHash("sha256").update(buf).digest("hex");
      if (!existingHashes.has(h)) return { buf, hash: h };
    }
    await sleep(900);
  }
  return null;
}

const foodFiles = walkWebp(path.join(PUBLIC_ASSETS, "food")).sort();
const seenHashes = new Map();
let replaced = 0;

for (const file of foodFiles) {
  const rel = path.relative(PUBLIC_ASSETS, file).replace(/\\/g, "/");
  const h = sha(file);
  if (!seenHashes.has(h)) {
    seenHashes.set(h, rel);
    continue;
  }
  console.log(
    `[DUPLICATE DETECTED] ${rel} matched ${seenHashes.get(h)} — fetching unique photo...`,
  );
  const queries = ALT_QUERIES[rel] ?? [
    path.basename(rel, ".webp").replace(/-/g, " ") + " Indian food dish",
  ];
  const replacement = await fetchDistinctImage(queries, new Set(seenHashes.keys()));
  if (replacement) {
    fs.writeFileSync(file, replacement.buf);
    seenHashes.set(replacement.hash, rel);
    replaced++;
    console.log(`[REPLACED UNIQUE] ${rel} (${Math.round(replacement.buf.length / 1024)} KB)`);
  } else {
    console.log(`[WARN] Could not find alternate photo for ${rel}`);
  }
}

console.log(
  `\nFood photo uniqueness check: ${seenHashes.size}/${foodFiles.length} unique food photos (replaced ${replaced}).`,
);
