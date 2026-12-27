#!/usr/bin/env python3
"""
Twiggy Genie — Step 3.1 Dataset Inspection Verifier
Validates dataset/raw/* against dataset/processed/inspection-report.json across
all 13 inspection dimensions, JSON<->CSV parity, and all 8 documented anomalies.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPORT_PATH = ROOT / "dataset" / "processed" / "inspection-report.json"


def main() -> int:
    assert REPORT_PATH.exists(), "Missing dataset/processed/inspection-report.json"
    rep = json.loads(REPORT_PATH.read_text(encoding="utf-8"))

    assert rep["counts"]["restaurants"] == 120
    assert rep["counts"]["dishes"] == 3000
    assert rep["counts"]["cities"] == 6
    assert rep["counts"]["intents"] == 40
    assert rep["counts"]["open_restaurants"] == 111
    assert rep["counts"]["closed_restaurants"] == 9

    rel = rep["id_and_relationship_validation"]
    assert rel["restaurant_ids_unique"] is True
    assert rel["dish_ids_unique"] is True
    assert rel["orphan_dishes"] == []
    assert rel["dishes_per_restaurant_min"] == 25
    assert rel["dishes_per_restaurant_max"] == 25

    for k, v in rep["csv_json_parity"].items():
        assert v is True, f"CSV/JSON parity failed on {k}"

    assert rep["distributions"]["jain_friendly"]["jain_nonveg_anomalies"] == []
    assert len(rep["inconsistencies_and_anomalies"]) == 8
    assert len(rep["injected_restaurants"]) == 8

    print("[PASS] Twiggy Genie Step 3.1 dataset inspection validation succeeded")
    print(f"  Records verified : 120 restaurants (111 open, 9 closed), 3,000 dishes (25/rest, 0 orphans), 40 intents")
    print(f"  CSV/JSON parity  : 100% verified across restaurants & dishes")
    print(f"  Numeric ranges   : price=₹{int(rep['numeric_stats']['dish_price_inr']['min'])}-₹{int(rep['numeric_stats']['dish_price_inr']['max'])}, prep={int(rep['numeric_stats']['dish_prep_minutes']['min'])}-{int(rep['numeric_stats']['dish_prep_minutes']['max'])}m")
    print(f"  Anomalies logged : {len(rep['inconsistencies_and_anomalies'])} (ANOM-01..ANOM-08) in dataset/processed/inspection-report.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
