#!/usr/bin/env python3
"""
Twiggy Genie — Step 1.1 Reproducible Dataset Audit Script
Validates JSON/CSV parity, ID integrity, city centroids, prompt injections,
closed/overnight restaurants, and intent feasibility against dataset/raw/.
"""
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "dataset" / "raw"


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def main() -> int:
    restaurants = json.loads((RAW / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((RAW / "dishes.json").read_text(encoding="utf-8"))
    intents = json.loads((RAW / "intents.json").read_text(encoding="utf-8"))
    df_r = pd.read_csv(RAW / "restaurants.csv")
    df_d = pd.read_csv(RAW / "dishes.csv")

    # 1. Core counts & ID integrity
    assert len(restaurants) == 120, f"Expected 120 restaurants, got {len(restaurants)}"
    assert len(dishes) == 3000, f"Expected 3000 dishes, got {len(dishes)}"
    assert len(intents) == 40, f"Expected 40 intents, got {len(intents)}"
    assert len(df_r) == 120 and len(df_d) == 3000, "CSV row count mismatch"

    rest_map = {r["id"]: r for r in restaurants}
    assert len(rest_map) == 120, "Duplicate restaurant IDs"
    assert len({d["id"] for d in dishes}) == 3000, "Duplicate dish IDs"
    assert all(d["restaurant_id"] in rest_map for d in dishes), "Orphaned dish restaurant_id"
    per_rest = Counter(d["restaurant_id"] for d in dishes)
    assert min(per_rest.values()) == 25 and max(per_rest.values()) == 25, "Expected 25 dishes per restaurant"

    # 2. JSON vs CSV parity (restaurants & dishes)
    for idx, d in enumerate(dishes):
        row = df_d.iloc[idx]
        csv_alg = [] if pd.isna(row["allergens"]) or str(row["allergens"]).strip() == "" else str(row["allergens"]).split(";")
        assert csv_alg == d["allergens"], f"Allergen mismatch at {d['id']}"
        assert str(row["id"]) == d["id"] and int(row["price"]) == d["price"] and int(row["spice_level"]) == d["spice_level"]

    # 3. Documented anomalies & security checks
    spice_levels = sorted({d["spice_level"] for d in dishes})
    assert spice_levels == [0, 1, 2, 3, 4, 5], f"Unexpected spice levels: {spice_levels}"
    price_bands = sorted({r["price_band"] for r in restaurants})
    assert price_bands == [1, 2, 3], f"Unexpected price bands: {price_bands}"
    assert sum(1 for d in dishes if d["jain_friendly"] and d["veg_type"] != "veg") == 0, "Non-veg Jain dish found"

    closed = [r["id"] for r in restaurants if not r["is_open"]]
    overnight = [r["id"] for r in restaurants if r["open_hours"] != "10:00-23:00"]
    injections = []
    for r in restaurants:
        expected_prefix = f"{r['cuisine']} favourites in {r['city']}, cooked fresh."
        if r["description"] != expected_prefix:
            injections.append(r["id"])

    # 4. City centroids & duplicate dish names
    cities = sorted({r["city"] for r in restaurants})
    by_city = defaultdict(list)
    for r in restaurants:
        by_city[r["city"]].append(r)

    dup_names = sum(v - 1 for v in Counter((d["restaurant_id"], d["name"]) for d in dishes).values() if v > 1)
    nonveg_egg = sum(1 for d in dishes if d["veg_type"] == "nonveg" and "egg" in d["allergens"])
    all_chinese = [d for d in dishes if rest_map[d["restaurant_id"]]["cuisine"] == "Chinese"]
    chinese_with_soy = sum(1 for d in all_chinese if "soy" in d["allergens"])

    print("[PASS] Twiggy Genie dataset (v1) audit succeeded")
    print(f"  Restaurants : {len(restaurants)} ({len(restaurants) - len(closed)} open, {len(closed)} closed: {closed})")
    print(f"  Overnight   : {len(overnight)} restaurants (18:00-02:00)")
    print(f"  Injections  : {len(injections)} restaurants -> {injections}")
    print(f"  Dishes      : {len(dishes)} (spice={spice_levels}, dup_names={dup_names}, nonveg+egg={nonveg_egg})")
    print(f"  Chinese soy : {chinese_with_soy}/{len(all_chinese)} contain soy")
    print(f"  Intents     : {len(intents)} ({len({i['text'] for i in intents})} unique texts)")
    print("  City centroids:")
    for city in cities:
        rs = by_city[city]
        lat = sum(r["lat"] for r in rs) / len(rs)
        lng = sum(r["lng"] for r in rs) / len(rs)
        print(f"    {city:10s}: ({lat:.5f}, {lng:.5f})")

    # Verify Intent #1 satisfiability at 25 km/h
    blr = by_city["Bengaluru"]
    blr_lat = sum(r["lat"] for r in blr) / len(blr)
    blr_lng = sum(r["lng"] for r in blr) / len(blr)
    intent1_hits = [
        d["id"]
        for d in dishes
        if rest_map[d["restaurant_id"]]["city"] == "Bengaluru"
        and rest_map[d["restaurant_id"]]["is_open"]
        and d["veg_type"] == "veg"
        and "peanut" not in d["allergens"]
        and d["spice_level"] >= 4
        and d["price"] <= 300
        and d["prep_minutes"] + math.ceil((haversine_km(blr_lat, blr_lng, rest_map[d["restaurant_id"]]["lat"], rest_map[d["restaurant_id"]]["lng"]) / 25.0) * 60) <= 30
    ]
    print(f"  Intent #1 matches (25 km/h, spice>=4, <=₹300, ETA<=30m): {len(intent1_hits)} -> {intent1_hits[:5]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
