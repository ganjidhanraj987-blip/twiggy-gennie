import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformRawDataset } from "./transform";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const RAW_DIR = path.join(REPO_ROOT, "dataset", "raw");
const PROCESSED_DIR = path.join(REPO_ROOT, "dataset", "processed");

export function runTransformCli(): void {
  const restaurants = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, "restaurants.json"), "utf8"),
  ) as unknown[];
  const dishes = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, "dishes.json"), "utf8"),
  ) as unknown[];
  const intents = JSON.parse(
    fs.readFileSync(path.join(RAW_DIR, "intents.json"), "utf8"),
  ) as unknown[];

  const result = transformRawDataset({ restaurants, dishes, intents });
  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(PROCESSED_DIR, "restaurants.normalized.json"),
    `${JSON.stringify(result.restaurants, null, 2)}\n`,
    "utf8",
  );
  fs.writeFileSync(
    path.join(PROCESSED_DIR, "dishes.normalized.json"),
    `${JSON.stringify(result.dishes, null, 2)}\n`,
    "utf8",
  );
  fs.writeFileSync(
    path.join(PROCESSED_DIR, "intents.normalized.json"),
    `${JSON.stringify(result.intents, null, 2)}\n`,
    "utf8",
  );

  console.log("[twiggy:database] TypeScript transformation pipeline completed:", result.summary);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runTransformCli();
}
