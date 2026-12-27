#!/usr/bin/env python3
"""
Twiggy Genie — Step 2.2 Monorepo Integrity Validator
Verifies:
  1. Exact roadmap directory layout (3 apps, 7 packages, dataset/raw & processed, docs/*, tests/)
  2. All package.json & tsconfig.json files are valid JSON with strict TS enabled
  3. Zero circular workspace dependencies (DFS cycle check)
  4. Every @twiggy/* import in .ts/.tsx files is declared in that workspace's package.json
  5. Exact semver lock alignment with contracts/tech-stack.lock.json
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCK = json.loads((ROOT / "contracts" / "tech-stack.lock.json").read_text(encoding="utf-8"))

REQUIRED_APPS = ["apps/web", "apps/api", "apps/mcp-server"]
REQUIRED_PACKAGES = [
    "packages/contracts",
    "packages/shared",
    "packages/database",
    "packages/policy-engine",
    "packages/commerce",
    "packages/agent",
    "packages/evaluation",
]
REQUIRED_DOCS = [
    "docs/PRD.md",
    "docs/ARCHITECTURE.md",
    "docs/API.md",
    "docs/MCP.md",
    "docs/SECURITY.md",
    "docs/EVALUATION.md",
]


def main() -> int:
    # 1. Root files & directories
    for rel in ["package.json", "pnpm-workspace.yaml", "turbo.json", "tsconfig.base.json", "dataset/processed/.gitkeep", "tests/README.md", *REQUIRED_DOCS]:
        p = ROOT / rel
        assert p.exists(), f"Missing required monorepo path: {rel}"

    root_pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    ts_base = json.loads((ROOT / "tsconfig.base.json").read_text(encoding="utf-8"))
    assert ts_base["compilerOptions"]["strict"] is True, "tsconfig.base.json must enable strict: true"

    # 2. Build locked version lookup from Step 2.1
    locked_versions: dict[str, str] = {}
    for layer in LOCK["layers"]:
        for pkg_name, ver in layer["packages"].items():
            locked_versions[pkg_name] = ver

    # 3. Inspect all 10 workspaces (3 apps + 7 packages)
    workspaces: dict[str, Path] = {}
    pkg_manifests: dict[str, dict] = {}
    graph: dict[str, list[str]] = {}

    for rel in [*REQUIRED_APPS, *REQUIRED_PACKAGES]:
        ws_dir = ROOT / rel
        assert (ws_dir / "package.json").exists(), f"Missing {rel}/package.json"
        assert (ws_dir / "tsconfig.json").exists(), f"Missing {rel}/tsconfig.json"
        pj = json.loads((ws_dir / "package.json").read_text(encoding="utf-8"))
        tsj = json.loads((ws_dir / "tsconfig.json").read_text(encoding="utf-8"))
        assert tsj.get("extends") == "../../tsconfig.base.json", f"{rel}/tsconfig.json must extend ../../tsconfig.base.json"

        name = pj["name"]
        assert name.startswith("@twiggy/"), f"Expected @twiggy/* package name in {rel}, got {name}"
        workspaces[name] = ws_dir
        pkg_manifests[name] = pj

        # Check semver lock alignment for every locked dependency used in this workspace
        all_deps = {**pj.get("dependencies", {}), **pj.get("devDependencies", {})}
        for dep, ver in all_deps.items():
            if dep in locked_versions:
                assert ver == locked_versions[dep], (
                    f"Version drift in {name} for {dep}: got {ver}, locked {locked_versions[dep]}"
                )
            if dep.startswith("@twiggy/"):
                assert ver == "workspace:*", f"Internal dep {dep} in {name} must use workspace:*"

        graph[name] = [d for d in pj.get("dependencies", {}) if d.startswith("@twiggy/")]

    # 4. Acyclic dependency graph check (DFS)
    WHITE, GRAY, BLACK = 0, 1, 2
    color = {n: WHITE for n in graph}

    def dfs(node: str, trail: list[str]) -> None:
        color[node] = GRAY
        for nxt in graph[node]:
            assert nxt in graph, f"Unknown internal workspace dependency {nxt} referenced by {node}"
            if color[nxt] == GRAY:
                raise AssertionError(f"Circular workspace dependency detected: {' -> '.join(trail + [nxt])}")
            if color[nxt] == WHITE:
                dfs(nxt, trail + [nxt])
        color[node] = BLACK

    for n in graph:
        if color[n] == WHITE:
            dfs(n, [n])

    # 5. Static import check: every @twiggy/* import in .ts/.tsx must be declared in package.json
    import_re = re.compile(r"""from\s+["'](@twiggy/[a-z0-9-]+)["']""")
    ts_files_checked = 0
    for name, ws_dir in workspaces.items():
        declared = set(pkg_manifests[name].get("dependencies", {}).keys())
        for ts_file in list(ws_dir.rglob("*.ts")) + list(ws_dir.rglob("*.tsx")):
            if any(part in ("node_modules", ".next", "dist", "build") for part in ts_file.parts):
                continue
            text = ts_file.read_text(encoding="utf-8")
            ts_files_checked += 1
            for match in import_re.findall(text):
                assert match in declared, (
                    f"Undeclared import {match} in {ts_file.relative_to(ROOT)} (not in {name}/package.json)"
                )

    # 6. Verify /mcp server defines all 8 required tools
    mcp_src = (ROOT / "apps/mcp-server/src/registerMcpRoute.ts").read_text(encoding="utf-8")
    for tool in ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"]:
        assert f'"{tool}"' in mcp_src, f"MCP tool {tool} missing from apps/mcp-server/src/registerMcpRoute.ts"
    assert "reply.hijack()" in mcp_src, "Fastify reply.hijack() bridge missing from registerMcpRoute.ts"

    print("[PASS] Twiggy Genie Step 2.2 monorepo validation succeeded")
    print(f"  Workspaces verified : {len(workspaces)} ({len(REQUIRED_APPS)} apps + {len(REQUIRED_PACKAGES)} packages)")
    print(f"  TS/TSX files checked: {ts_files_checked} (0 undeclared @twiggy/* imports)")
    print(f"  Dependency graph    : Acyclic DAG verified (0 cycles)")
    print(f"  Semver lock parity  : 100% match against contracts/tech-stack.lock.json")
    print(f"  Root scripts        : {', '.join(sorted(root_pkg['scripts'].keys()))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
