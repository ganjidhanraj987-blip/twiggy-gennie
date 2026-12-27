import fs from "node:fs";
import path from "node:path";
import type { AppEnv } from "./env";

/**
 * Lightweight zero-dependency .env parser supporting comments and quoted values.
 */
export function parseDotEnvContent(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/**
 * Loads environment variables in deterministic precedence order without overriding
 * values already injected by the OS / Railway / Render / Vercel secret manager:
 *   1. Existing process.env (highest priority)
 *   2. .env.<profile>.local
 *   3. .env.<profile>
 *   4. .env.local
 *   5. .env (lowest priority)
 */
export function loadEnvFilesForProfile(
  rootDir: string,
  profile: AppEnv = (process.env.APP_ENV as AppEnv) ?? (process.env.NODE_ENV as AppEnv) ?? "development",
  targetEnv: Record<string, string | undefined> = process.env,
): string[] {
  const candidates = [
    `.env.${profile}.local`,
    `.env.${profile}`,
    ".env.local",
    ".env",
  ];
  const loadedFiles: string[] = [];

  for (const filename of candidates) {
    const fullPath = path.join(rootDir, filename);
    if (!fs.existsSync(fullPath)) continue;
    const parsed = parseDotEnvContent(fs.readFileSync(fullPath, "utf8"));
    for (const [k, v] of Object.entries(parsed)) {
      if (targetEnv[k] === undefined) {
        targetEnv[k] = v;
      }
    }
    loadedFiles.push(filename);
  }
  return loadedFiles;
}
