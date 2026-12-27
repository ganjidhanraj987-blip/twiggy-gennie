#!/usr/bin/env node
/**
 * Safe local environment bootstrapper for Twiggy Genie.
 * Copies .env.development.example -> .env.development.local (and apps/web/.env.local)
 * WITHOUT overwriting existing local credential files.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const pairs = [
  [".env.development.example", ".env.development.local"],
  [".env.test.example", ".env.test.local"],
  ["apps/web/.env.development.example", "apps/web/.env.local"],
];

for (const [srcRel, dstRel] of pairs) {
  const src = path.join(root, srcRel);
  const dst = path.join(root, dstRel);
  if (fs.existsSync(dst)) {
    console.log(`[skip] ${dstRel} already exists (preserving your local credentials)`);
  } else {
    fs.copyFileSync(src, dst);
    console.log(`[created] ${dstRel} from ${srcRel}`);
  }
}

console.log("\nNext steps:");
console.log("  1. Set GOOGLE_GENERATIVE_AI_API_KEY in .env.development.local");
console.log(
  "  2. Start local Postgres (docker compose up -d) OR paste your Neon 'dev' branch DATABASE_URL",
);
console.log(
  "  3. Never commit any .env.*.local file — staging & production secrets belong only in Railway/Render/Vercel.",
);
