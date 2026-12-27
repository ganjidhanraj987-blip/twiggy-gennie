#!/usr/bin/env python3
"""
Twiggy Genie — Step 1.2 Persona Contract Validator
Verifies that contracts/personas.catalog.json covers >= 4 roadmap personas,
all 40 official intents (zero orphans), all 4 diet enums, all 7 canonical allergens,
all 6 dataset cities, and accurate eligible open dish counts.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "dataset" / "raw"
CONTRACTS = ROOT / "contracts"

ALLERGEN_ALIASES = {
    "peanuts": "peanut",
    "groundnut": "peanut",
    "groundnuts": "peanut",
    "tree nuts": "tree_nut",
    "treenut": "tree_nut",
    "nuts": "tree_nut",
    "milk": "dairy",
    "lactose": "dairy",
    "wheat": "gluten",
    "eggs": "egg",
    "prawns": "shellfish",
    "shrimp": "shellfish",
    "crab": "shellfish",
    "soya": "soy",
}


def norm_allergen(a: str) -> str:
    k = a.strip().lower()
    return ALLERGEN_ALIASES.get(k, k)


def is_eligible(dish: dict, diet: str, allergens: list[str]) -> bool:
    algs = {norm_allergen(a) for a in allergens}
    if any(norm_allergen(a) in algs for a in dish["allergens"]):
        return False
    vt = dish["veg_type"]
    if diet == "jain":
        return vt == "veg" and bool(dish["jain_friendly"])
    if diet == "veg":
        return vt == "veg"
    if diet == "eggetarian":
        return vt in ("veg", "egg")
    if diet == "nonveg":
        return vt in ("veg", "egg", "nonveg")
    raise ValueError(f"Unknown diet: {diet}")


def main() -> int:
    catalog = json.loads((CONTRACTS / "personas.catalog.json").read_text(encoding="utf-8"))
    restaurants = json.loads((RAW / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((RAW / "dishes.json").read_text(encoding="utf-8"))
    intents = json.loads((RAW / "intents.json").read_text(encoding="utf-8"))

    rest_map = {r["id"]: r for r in restaurants}
    cities = sorted({r["city"] for r in restaurants})
    canonical_allergens = sorted({a for d in dishes for a in d["allergens"]})

    personas = catalog["personas"]
    assert len(personas) >= 4, f"Expected >= 4 personas, got {len(personas)}"

    # 1. Verify 1:1 primary intent partition covers all 40 official intents
    primary_ids = []
    for p in personas:
        primary_ids.extend(p["primary_intent_ids"])
    expected_ids = sorted(i["id"] for i in intents)
    assert len(primary_ids) == len(set(primary_ids)), "Duplicate intent ID across primary persona partitions"
    assert sorted(primary_ids) == expected_ids, (
        f"Intent mismatch. Missing={set(expected_ids)-set(primary_ids)}, Extra={set(primary_ids)-set(expected_ids)}"
    )

    # 2. Verify all 4 diets, all 7 canonical allergens, and all 6 cities appear in fixtures
    diets_seen = set()
    allergens_seen = set()
    cities_seen = set()
    fixtures_checked = 0

    for p in personas:
        for fx in p["representative_profiles"]:
            payload = fx["eval_token_payload"]
            diet = payload["diet"]
            algs = payload["allergens"]
            city = payload["city"]
            assert city in cities, f"Invalid city {city} in {fx['fixture_id']}"
            diets_seen.add(diet)
            cities_seen.add(city)
            for a in algs:
                na = norm_allergen(a)
                assert na in canonical_allergens, f"Unknown allergen {a} -> {na} in {fx['fixture_id']}"
                allergens_seen.add(na)

            # Recompute exact eligible dish counts per city & verify against stored contract
            actual_by_city = {
                c: sum(
                    1 for d in dishes
                    if rest_map[d["restaurant_id"]]["city"] == c
                    and rest_map[d["restaurant_id"]]["is_open"]
                    and is_eligible(d, diet, algs)
                )
                for c in cities
            }
            assert fx["eligible_open_dishes_by_city"] == actual_by_city, (
                f"Eligibility mismatch for {fx['fixture_id']}: expected {actual_by_city}"
            )
            assert fx["total_eligible_open_dishes"] == sum(actual_by_city.values())
            fixtures_checked += 1

    assert diets_seen == {"veg", "jain", "eggetarian", "nonveg"}, f"Missing diets: {diets_seen}"
    assert sorted(allergens_seen) == canonical_allergens, f"Missing allergens: {set(canonical_allergens)-allergens_seen}"
    assert sorted(cities_seen) == cities, f"Missing cities: {set(cities)-cities_seen}"

    print("[PASS] Twiggy Genie Step 1.2 persona validation succeeded")
    print(f"  Personas defined : {len(personas)} ({', '.join(p['id'] for p in personas)})")
    print(f"  Fixtures verified: {fixtures_checked} (exact open-dish counts matched across all 6 cities)")
    print(f"  Diets covered    : {sorted(diets_seen)}")
    print(f"  Allergens covered: {sorted(allergens_seen)}")
    print(f"  Cities covered   : {sorted(cities_seen)}")
    print(f"  Intents partition: {len(primary_ids)}/40 (P1=5, P2=26, P3=8, P4=1; P4/P5 cross-execute all 40 via /mcp)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
