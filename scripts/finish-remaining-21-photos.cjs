const fs = require("node:fs");
const path = require("node:path");

const UA = "TwiggyGeniePhotoFetcher/1.1 (https://twiggy-genie.local; dev@twiggy-genie.local)";
const ASSETS_DIR = path.resolve("apps/web/public/assets");

const REMAINING_21 = [
  {
    key: "hero/homepage-hero",
    w: 1600,
    unsplash: "https://unsplash.com/photos/food-photography-of-bowl-of-chicken-biryani-OterGMpkdsM",
    commonsFile: "Indian_thali,_fully_vegetarian_rice_dish,_photographed_at_a_hotel_in_New_Market,_Kolkata,_West_Bengal,_India,_October_21,_2023.jpg",
    search: "Indian food thali curry feast",
  },
  {
    key: "hero/promotional-banner",
    w: 1600,
    unsplash: "https://unsplash.com/photos/delicious-indian-butter-chicken-served-with-rice-8zLfugmjMLc",
    commonsFile: "Butter_Chicken,_Beef_Masala,_Spinach+Potato,_rice,_roti_-_close-up_-_Zam_Zam_AUD8.50_(4833724803).jpg",
    search: "North Indian curry feast naan",
  },
  {
    key: "restaurants/restaurant-interior/dining-warm",
    w: 900,
    unsplash: "https://unsplash.com/photos/an-indian-restaurant-with-empty-chairs-and-tables-GrI16P0j1rs",
    commonsFile: null,
    search: "Indian restaurant dining room interior",
  },
  {
    key: "food/biryani/hyderabadi-biryani",
    w: 900,
    unsplash: "https://unsplash.com/photos/chicken-biryani-bowl-with-glazed-leg-P8S2vKD5dk8",
    commonsFile: "Hyderabadi_Biryani.jpg",
    search: "Hyderabadi chicken biryani",
  },
  {
    key: "food/biryani/mutton-biryani",
    w: 900,
    unsplash: "https://unsplash.com/photos/hands-serving-chicken-biryani-with-lemon-and-sauce-on-table-zVT0sPIo58g",
    commonsFile: "Hyderabadi_mutton_biryani.jpg",
    search: "Hyderabadi mutton biryani",
  },
  {
    key: "food/biryani/paneer-biryani",
    w: 900,
    unsplash: "https://unsplash.com/photos/vegetable-biryani-bowl-with-cilantro-BVu2PTKxGm8",
    commonsFile: null,
    search: "paneer biryani Indian rice",
  },
  {
    key: "food/south-indian/idli-sambar",
    w: 900,
    unsplash: null,
    commonsFile: "Idli_Sambar.JPG",
    search: "idli sambar chutney South Indian",
  },
  {
    key: "food/north-indian/paneer-butter-masala",
    w: 900,
    unsplash: "https://unsplash.com/photos/a-table-topped-with-bowls-of-food-and-a-plate-of-nachos-gml9g1kRQcM",
    commonsFile: "Paneer_Butter_Masala_-_Garnished.jpg",
    search: "Paneer Butter Masala curry",
  },
  {
    key: "food/north-indian/butter-chicken",
    w: 900,
    unsplash: "https://unsplash.com/photos/delicious-indian-butter-chicken-served-with-rice-8zLfugmjMLc",
    commonsFile: "Butter_Chicken.jpg",
    search: "Murgh Makhani Butter Chicken",
  },
  {
    key: "food/north-indian/dal-makhani",
    w: 900,
    unsplash: "https://unsplash.com/photos/dal-makhani-with-rice-and-flatbread-YNMLJcE9sdk",
    commonsFile: "Dal_Makhani..JPG",
    search: "Dal Makhani Indian lentil curry",
  },
  {
    key: "food/north-indian/chole-bhature",
    w: 900,
    unsplash: "https://unsplash.com/photos/chana-masala-with-fried-bhatura-bread-Idh9dnG2v8w",
    commonsFile: "Chole_Bhature-01.jpg",
    search: "Chole Bhature Punjabi",
  },
  {
    key: "food/chinese/hakka-noodles",
    w: 900,
    unsplash: null,
    commonsFile: "Hakka_Noodles,_Veg_Manchurian_PK009.jpg",
    search: "Hakka noodles stir fry",
  },
  {
    key: "food/chinese/chilli-paneer",
    w: 900,
    unsplash: null,
    commonsFile: "Chilli_Paneer.JPG",
    search: "Chilli Paneer Indian Chinese",
  },
  {
    key: "food/chinese/schezwan-fried-rice",
    w: 900,
    unsplash: "https://unsplash.com/photos/vegetable-fried-rice-dinner-bowl-Dw7VJUN7fSE",
    commonsFile: null,
    search: "Schezwan spicy fried rice",
  },
  {
    key: "food/street-food/pav-bhaji",
    w: 900,
    unsplash: "https://unsplash.com/photos/JfCHn6H6AHY",
    commonsFile: "Pav_Bhaji.jpg",
    search: "Pav Bhaji Mumbai",
  },
  {
    key: "food/street-food/vada-pav",
    w: 900,
    unsplash: "https://unsplash.com/photos/vada-pav-and-buns-a-delicious-indian-street-food-mt5uiK-PAD4",
    commonsFile: "Vada_Pav.jpg",
    search: "Vada Pav Mumbai snack",
  },
  {
    key: "food/street-food/bhel-puri",
    w: 900,
    unsplash: "https://unsplash.com/photos/bhel-puri-snack-on-newspaper-njTRk9XkYPc",
    commonsFile: "Bhelpuri.JPG",
    search: "Bhel puri chaat snack",
  },
  {
    key: "food/street-food/chicken-kathi-roll",
    w: 900,
    unsplash: null,
    commonsFile: "Kathi_Roll.jpg",
    search: "Kathi roll wrap Indian",
  },
  {
    key: "food/desserts/gulab-jamun",
    w: 900,
    unsplash: "https://unsplash.com/photos/red-round-fruits-in-black-cooking-pan-uwu2ZLDmX8k",
    commonsFile: "Gulab_Jamun.jpg",
    search: "Gulab Jamun sweet",
  },
  {
    key: "food/healthy/grilled-chicken-bowl",
    w: 900,
    unsplash: "https://unsplash.com/photos/grilled-chicken-bowl-with-corn-RmAqxtWD7O0",
    commonsFile: null,
    search: "grilled chicken salad bowl healthy",
  },
  {
    key: "food/healthy/paneer-tikka-salad",
    w: 900,
    unsplash: "https://unsplash.com/photos/paneer-tikka-with-sauce-on-plate--ul2aToREjI",
    commonsFile: "Paneer_tikka.jpg",
    search: "Paneer tikka grilled salad",
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function detectImageType(buf) {
  if (!buf || buf.length < 6000) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: ".jpg", mime: "image/jpeg" };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: ".png", mime: "image/png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { ext: ".webp", mime: "image/webp" };
  return null;
}

async function downloadPhoto(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "image/jpeg,image/webp,image/png,*/*" },
        redirect: "follow",
      });
      if (res.status === 429) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      const info = detectImageType(buf);
      if (info) return { buf, ...info, sourceUrl: url };
      return null;
    } catch {
      await sleep(700);
    }
  }
  return null;
}

async function fetchFromUnsplashPage(pageUrl, width) {
  if (!pageUrl) return null;
  try {
    const res = await fetch(pageUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const ogMatch =
      html.match(/property="og:image"\s+content="(https:\/\/images\.unsplash\.com\/photo-[^"&]+)"/i) ||
      html.match(/(https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9_-]+)/);
    if (!ogMatch) return null;
    const baseImgUrl = ogMatch[1].split("?")[0];
    const sizedUrl = `${baseImgUrl}?auto=format&fit=crop&w=${width}&q=82`;
    const dl = await downloadPhoto(sizedUrl);
    if (dl) return { ...dl, pageUrl };
  } catch {
    // fall through
  }
  return null;
}

async function fetchFromCommonsFile(fileName) {
  if (!fileName) return null;
  try {
    const api =
      "https://commons.wikimedia.org/w/api.php?action=query&titles=" +
      encodeURIComponent("File:" + fileName) +
      "&prop=imageinfo&iiprop=url|mime|size&format=json";
    const res = await fetch(api, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const ii = pages[0]?.imageinfo?.[0];
    if (!ii?.url) return null;
    // Direct original file URL bypasses Wikimedia Thumbor 429 limits completely!
    const dl = await downloadPhoto(ii.url);
    if (dl) return { ...dl, pageUrl: ii.descriptionurl || ii.url };
  } catch {
    // fall through
  }
  return null;
}

async function fetchFromCommonsSearch(query) {
  try {
    const api =
      "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8" +
      `&gsrsearch=${encodeURIComponent(query)}` +
      "&prop=imageinfo&iiprop=url|mime|size&format=json";
    const res = await fetch(api, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const p of pages) {
      const ii = p.imageinfo?.[0];
      if (!ii?.url) continue;
      if (ii.mime !== "image/jpeg" && ii.mime !== "image/png" && ii.mime !== "image/webp") continue;
      if ((ii.width || 0) < 400 || (ii.size || 0) > 6_000_000) continue;
      const dl = await downloadPhoto(ii.url);
      if (dl) return { ...dl, pageUrl: ii.descriptionurl || ii.url };
    }
  } catch {
    // fall through
  }
  return null;
}

async function main() {
  console.log("Fetching the remaining 21 real photographs (Unsplash + direct Wikimedia Commons originals)...");
  const updated = new Map();
  let okCount = 0;

  for (let i = 0; i < REMAINING_21.length; i++) {
    const item = REMAINING_21[i];
    let photo = await fetchFromUnsplashPage(item.unsplash, item.w);
    let via = "Unsplash";
    if (!photo) {
      photo = await fetchFromCommonsFile(item.commonsFile);
      via = "Commons-Direct";
    }
    if (!photo) {
      photo = await fetchFromCommonsSearch(item.search);
      via = "Commons-Search";
    }

    if (photo) {
      const destPath = path.join(ASSETS_DIR, item.key + photo.ext);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, photo.buf);
      for (const oldExt of [".webp", ".jpg", ".png"]) {
        if (oldExt !== photo.ext) {
          const oldPath = path.join(ASSETS_DIR, item.key + oldExt);
          if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }
      }
      const url = `/assets/${item.key}${photo.ext}`;
      updated.set(item.key, { url, mime: photo.mime, sourceUrl: photo.pageUrl });
      okCount++;
      console.log(`  [${String(i + 1).padStart(2, "0")}/21] OK (${via.padEnd(14)}) ${item.key}${photo.ext} (${Math.round(photo.buf.length / 1024)} KB)`);
    } else {
      console.log(`  [${String(i + 1).padStart(2, "0")}/21] MISS ${item.key}`);
    }
    await sleep(600);
  }

  // Update catalog.ts, foodPhotography.ts, and image-library.test.ts with the newly downloaded paths
  const catalogPath = "packages/shared/src/imageLibrary/catalog.ts";
  let catalogSrc = fs.readFileSync(catalogPath, "utf8");
  for (const [key, info] of updated.entries()) {
    const escaped = key.replace(/\//g, "\\/");
    catalogSrc = catalogSrc.replace(
      new RegExp(`("assetKey": "${escaped}",[\\s\\S]*?"storageUrl": ")[^"]+("[\\s\\S]*?"mimeType": ")[^"]+(")`),
      `$1${info.url}$2${info.mime}$3`
    );
  }
  fs.writeFileSync(catalogPath, catalogSrc, "utf8");
  console.log("[patched] " + catalogPath);

  const fpPath = "apps/web/src/design-system/foodPhotography.ts";
  let fpSrc = fs.readFileSync(fpPath, "utf8");
  for (const [key, info] of updated.entries()) {
    fpSrc = fpSrc.replace(new RegExp(`/assets/${key.replace(/\//g, "\\/")}\\.(webp|jpg|png|svg)`, "g"), info.url);
  }
  fs.writeFileSync(fpPath, fpSrc, "utf8");
  console.log("[patched] " + fpPath);

  const testPath = "tests/unit/image-library.test.ts";
  let testSrc = fs.readFileSync(testPath, "utf8");
  if (updated.has("food/biryani/paneer-biryani")) {
    testSrc = testSrc.replace(/expect\(pb\.src\)\.toBe\("[^"]+"\);/, `expect(pb.src).toBe("${updated.get("food/biryani/paneer-biryani").url}");`);
  }
  if (updated.has("hero/homepage-hero")) {
    testSrc = testSrc.replace(/expect\(resolveHeroImage\("homepage"\)\.src\)\.toBe\("[^"]+"\);/, `expect(resolveHeroImage("homepage").src).toBe("${updated.get("hero/homepage-hero").url}");`);
  }
  fs.writeFileSync(testPath, testSrc, "utf8");
  console.log("[patched] " + testPath);

  // Final audit: count how many legacy .webp files remain
  const remainingWebp = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith(".webp")) remainingWebp.push(path.relative(ASSETS_DIR, f));
    }
  };
  walk(ASSETS_DIR);
  console.log(`\nCompleted: ${okCount}/21 upgraded -> ${32 + okCount}/53 total real photographs! Remaining .webp fallbacks: ${remainingWebp.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
