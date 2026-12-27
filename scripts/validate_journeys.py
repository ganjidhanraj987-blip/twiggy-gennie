#!/usr/bin/env python3
"""
Twiggy Genie — Step 1.3 User Journeys Contract Validator
Verifies all 10 required journeys (J01-J10), persona coverage (P1-P5),
all 8 mandatory MCP tools, POST /api/eval/token, all 40 official intents,
order lifecycle & cancellation state machine, and every cited dataset ID.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "dataset" / "raw"
CONTRACTS = ROOT / "contracts"

REQUIRED_MCP_TOOLS = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}

REQUIRED_LIFECYCLE = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]


def main() -> int:
    catalog = json.loads((CONTRACTS / "journeys.catalog.json").read_text(encoding="utf-8"))
    personas_cat = json.loads((CONTRACTS / "personas.catalog.json").read_text(encoding="utf-8"))
    restaurants = json.loads((RAW / "restaurants.json").read_text(encoding="utf-8"))
    dishes = json.loads((RAW / "dishes.json").read_text(encoding="utf-8"))
    intents = json.loads((RAW / "intents.json").read_text(encoding="utf-8"))

    rest_map = {r["id"]: r for r in restaurants}
    dish_map = {d["id"]: d for d in dishes}
    persona_ids = {p["id"] for p in personas_cat["personas"]}

    journeys = catalog["journeys"]
    assert len(journeys) == 10, f"Expected 10 roadmap journeys, got {len(journeys)}"
    expected_jids = [f"J{i:02d}" for i in range(1, 11)]
    assert [j["id"] for j in journeys] == expected_jids, f"Journey IDs mismatch: {[j['id'] for j in journeys]}"

    # 1. Verify order lifecycle & confirmation invariants
    lc = catalog["order_lifecycle"]
    assert lc["states"] == REQUIRED_LIFECYCLE, f"Lifecycle states mismatch: {lc['states']}"
    assert lc["cancellable_states"] == ["PLACED", "ACCEPTED"]
    assert set(lc["cancellable_states"]).isdisjoint(set(lc["non_cancellable_states"]))
    conf = catalog["confirmation_state_machine"]
    assert conf["high_value_threshold_inr"] == 2000
    assert conf["ttl_seconds"] > 0

    # 2. Verify personas, MCP tools, REST eval token, intents, and dataset IDs
    personas_used = set()
    mcp_tools_used = set()
    rest_endpoints_used = set()
    intents_covered = set()
    examples_verified = 0

    for j in journeys:
        assert len(j["happy_path"]) >= 3, f"{j['id']} happy_path too short"
        assert len(j["error_and_edge_paths"]) >= 2, f"{j['id']} needs >= 2 error/edge paths"
        assert len(j["acceptance_criteria"]) >= 2, f"{j['id']} needs >= 2 acceptance criteria"

        for pid in j["personas"]:
            assert pid in persona_ids, f"Unknown persona {pid} in {j['id']}"
            personas_used.add(pid)
        for t in j["mcp_tools"]:
            assert t in REQUIRED_MCP_TOOLS, f"Unexpected MCP tool {t} in {j['id']}"
            mcp_tools_used.add(t)
        for ep in j["rest_endpoints"]:
            rest_endpoints_used.add(ep)
        for iid in j["intent_ids_covered"]:
            intents_covered.add(iid)

        ex = j["verified_dataset_example"]
        rid = ex["restaurant_id"]
        did = ex["dish_id"]
        assert rid in rest_map, f"Invalid restaurant_id {rid} in {j['id']}"
        assert did in dish_map, f"Invalid dish_id {did} in {j['id']}"
        assert dish_map[did]["restaurant_id"] == rid, f"Dish {did} does not belong to {rid} in {j['id']}"
        assert rest_map[rid]["city"] == ex["city"], f"City mismatch for {rid} in {j['id']}"
        examples_verified += 1

    assert personas_used == persona_ids, f"Uncovered personas: {persona_ids - personas_used}"
    assert mcp_tools_used == REQUIRED_MCP_TOOLS, f"Uncovered MCP tools: {REQUIRED_MCP_TOOLS - mcp_tools_used}"
    assert "POST /api/eval/token" in rest_endpoints_used, "Missing POST /api/eval/token in journeys"
    expected_intent_ids = {i["id"] for i in intents}
    assert intents_covered == expected_intent_ids, f"Uncovered intents: {expected_intent_ids - intents_covered}"

    print("[PASS] Twiggy Genie Step 1.3 user journeys validation succeeded")
    print(f"  Journeys verified : {len(journeys)} ({', '.join(expected_jids)})")
    print(f"  Personas covered  : {sorted(personas_used)} (5/5)")
    print(f"  MCP tools covered : {len(mcp_tools_used)}/8 ({', '.join(sorted(mcp_tools_used))})")
    print(f"  Intents covered   : {len(intents_covered)}/40")
    print(f"  Dataset examples  : {examples_verified}/10 verified against raw restaurants.json & dishes.json")
    print(f"  Lifecycle states  : {' -> '.join(lc['states'])} (cancel window: {', '.join(lc['cancellable_states'])})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
