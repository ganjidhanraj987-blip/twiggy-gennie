import { ALLERGEN_ALIASES } from "@twiggy/contracts";

export function normalizeAllergen(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const underscore = cleaned.replace(/ /g, "_");
  return ALLERGEN_ALIASES[cleaned] ?? ALLERGEN_ALIASES[underscore] ?? underscore;
}

export function normalizeAllergens(inputs: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const item of inputs) {
    if (item.trim().length > 0) {
      unique.add(normalizeAllergen(item));
    }
  }
  return Array.from(unique).sort();
}
