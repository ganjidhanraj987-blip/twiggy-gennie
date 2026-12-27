#!/usr/bin/env python3
"""
Twiggy Genie — Zero-Bug Deep Static Audit Validator (Gate #68)
Verifies across ALL TypeScript/TSX files in the monorepo:
  1. Zero missing imported symbols from @twiggy/* or relative modules (TS2305)
  2. Zero duplicate top-level exports in the same file
  3. Zero invalid ERROR_CODES.<KEY> property accesses (TS2339)
  4. Zero signature mismatches on calculateDeliveryEtaMinutes, computeCartHash,
     assertDishAllowedForUser, validateBudget, and verifyConfirmationRecord
  5. Zero .violations[0]?.message bugs on PolicyCheckResult / BudgetValidationResult
  6. Zero TS6059 rootDir blockers in workspace tsconfig.json files
  7. Zero Tailwind v4-only invalid classes (shadow-xs, backdrop-blur-xs, etc.) in v3.4 web app
  8. Zero invalid Prisma model delegate calls
  9. Native Next.js App Router icon.svg present (zero /favicon.ico 404s)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def collect_direct_exports(file_path: Path):
    txt = file_path.read_text(encoding="utf-8")
    names = set()
    stars = []
    for m in re.finditer(r"^\s*export\s+(?:declare\s+)?(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)", txt, re.M):
        names.add(m.group(1))
    if re.search(r"^\s*export\s+default\b", txt, re.M):
        names.add("default")
    for m in re.finditer(r"^\s*export\s+(?:type\s+)?\{([^}]*)\}", txt, re.M | re.S):
        for part in m.group(1).split(","):
            part = re.sub(r"//.*", "", part).strip()
            part = re.sub(r"^type\s+", "", part).strip()
            if not part:
                continue
            names.add(part.split(" as ")[-1].strip() if " as " in part else part)
    for m in re.finditer(r'^\s*export\s+\*\s+from\s+["\x27]([^"\x27]+)["\x27]', txt, re.M):
        stars.append(m.group(1))
    for m in re.finditer(r'^\s*export\s+\*\s+as\s+([A-Za-z0-9_$]+)\s+from\s+["\x27]([^"\x27]+)["\x27]', txt, re.M):
        names.add(m.group(1))
    return names, stars

def resolve_rel_file(src_file: Path, spec: str):
    base = (src_file.parent / spec).resolve()
    cands = [base, Path(str(base) + ".ts"), Path(str(base) + ".tsx"), base / "index.ts", base / "index.tsx"]
    if spec.endswith(".js"):
        stem = str(base)[:-3]
        cands.extend([Path(stem + ".ts"), Path(stem + ".tsx")])
    for c in cands:
        if c.exists() and c.is_file():
            return c
    return None

def main() -> int:
    ws_entries = {}
    for base in ("apps", "packages"):
        for d in sorted((ROOT / base).iterdir()):
            pj_p = d / "package.json"
            if pj_p.exists():
                pj = json.loads(pj_p.read_text(encoding="utf-8"))
                entry = (d / (pj.get("main") or "./src/index.ts")).resolve()
                if entry.exists():
                    ws_entries[pj["name"]] = entry
                for sub, target_rel in (pj.get("exports") or {}).items():
                    if sub != "." and isinstance(target_rel, str):
                        sub_entry = (d / target_rel).resolve()
                        if sub_entry.exists():
                            ws_entries[f"{pj['name']}/{sub.lstrip('./')}"] = sub_entry

    memo = {}
    def get_all_exports(fp: Path, visiting=None):
        if fp in memo:
            return memo[fp]
        if visiting is None:
            visiting = set()
        if fp in visiting:
            return set()
        visiting.add(fp)
        names, stars = collect_direct_exports(fp)
        for sp in stars:
            target = ws_entries.get(sp) if sp in ws_entries else resolve_rel_file(fp, sp)
            if target:
                names |= get_all_exports(target, visiting)
        visiting.remove(fp)
        memo[fp] = names
        return names

    const_ts = (ROOT / "packages/contracts/src/constants.ts").read_text(encoding="utf-8")
    m_ec = re.search(r"export const ERROR_CODES\s*=\s*\{([\s\S]*?)\}\s*as const;", const_ts)
    assert m_ec, "ERROR_CODES missing"
    valid_error_codes = set(re.findall(r"^\s*([A-Z0-9_]+)\s*:", m_ec.group(1), re.M))

    schema_txt = (ROOT / "packages/database/prisma/schema.prisma").read_text(encoding="utf-8")
    prisma_delegates = {
        m.group(1)[0].lower() + m.group(1)[1:]
        for m in re.finditer(r"^model\s+(\w+)\s*\{", schema_txt, re.M)
    }

    named_import_re = re.compile(
        r'^\s*import\s+(?:type\s+)?(?:[A-Za-z0-9_$]+\s*,\s*)?\{([^}]+)\}\s*from\s*["\x27]([^"\x27]+)["\x27]',
        re.M | re.S,
    )
    tw_v4_only = re.compile(r"\b(shadow-xs|backdrop-blur-xs|rounded-xs|ring-xs|blur-xs|outline-hidden)\b")

    SKIP_DIRS = {"node_modules", ".next", "dist", "build", "coverage"}
    all_ts = sorted(p for p in list(ROOT.rglob("*.ts")) + list(ROOT.rglob("*.tsx")) if not (SKIP_DIRS & set(p.parts)))

    missing_syms = []
    dup_exports = []
    bad_ec = []
    bad_prisma = []
    bad_sigs = []
    bad_viol_msg = []
    bad_tw = []

    for f in all_ts:
        rel = f.relative_to(ROOT).as_posix()
        txt = f.read_text(encoding="utf-8")

        seen = set()
        for m in re.finditer(r"^\s*export\s+(?:async\s+)?(function|const|let|var|class|interface|type|enum)\s+([A-Za-z0-9_$]+)", txt, re.M):
            key = (m.group(2), "type" if m.group(1) in ("type", "interface") else "value")
            if key in seen:
                dup_exports.append((rel, m.group(2)))
            seen.add(key)

        for m in named_import_re.finditer(txt):
            raw_syms, spec = m.group(1), m.group(2)
            target = ws_entries.get(spec) if spec in ws_entries else (resolve_rel_file(f, spec) if spec.startswith(".") else None)
            if not target or target.suffix not in (".ts", ".tsx"):
                continue
            exported = get_all_exports(target)
            for part in raw_syms.split(","):
                part = re.sub(r"//.*", "", part).strip()
                part = re.sub(r"^type\s+", "", part).strip()
                if not part:
                    continue
                orig = part.split(" as ")[0].strip()
                if orig and orig not in exported:
                    missing_syms.append((rel, spec, orig))

        for m in re.finditer(r"\bERROR_CODES\.([A-Z0-9_]+)\b", txt):
            if m.group(1) not in valid_error_codes:
                bad_ec.append((rel, m.group(1)))

        for m in re.finditer(r"\b(?:prisma|tx)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*\.", txt):
            if not m.group(1).startswith("$") and m.group(1) not in prisma_delegates:
                bad_prisma.append((rel, m.group(1)))

        if re.search(r"\bcalculateDeliveryEtaMinutes\s*\(\s*\{", txt):
            bad_sigs.append((rel, "calculateDeliveryEtaMinutes called with object"))
        if re.search(r"\bassertDishAllowedForUser\s*\(\s*\{\s*user\s*:", txt):
            bad_sigs.append((rel, "assertDishAllowedForUser called with { user } wrapper"))
        if re.search(r"\bvalidateBudget\s*\(\s*\{\s*orderTotalInr\s*:", txt):
            bad_sigs.append((rel, "validateBudget called with { orderTotalInr } wrapper"))
        if re.search(r"\bverifyConfirmationRecord\s*\(\s*\{\s*record\s*:", txt):
            bad_sigs.append((rel, "verifyConfirmationRecord called with { record } wrapper"))
        if re.search(r"\bcomputeCartHash\s*\(\s*(?!\{|input\b)[A-Za-z0-9_$.]+\s*,", txt):
            bad_sigs.append((rel, "computeCartHash called with positional args"))
        if re.search(r"(?:violations|warnings)\s*\[[^\]]+\]\??\.\s*message\b", txt):
            bad_viol_msg.append(rel)

        if rel.startswith("apps/web/src/"):
            hits = tw_v4_only.findall(txt)
            if hits:
                bad_tw.append((rel, sorted(set(hits))))
            if re.search(r'from\s+["\x27]@twiggy/shared["\x27]', txt):
                bad_sigs.append((rel, "apps/web must import @twiggy/shared/image-library (not root @twiggy/shared which pulls node:*)"))

    bad_tsconfigs = []
    for base in ("apps", "packages"):
        for d in sorted((ROOT / base).iterdir()):
            if d.name == "web":
                continue
            ts_p = d / "tsconfig.json"
            if ts_p.exists():
                tsj = json.loads(ts_p.read_text(encoding="utf-8"))
                if "rootDir" in tsj.get("compilerOptions", {}):
                    bad_tsconfigs.append(ts_p.relative_to(ROOT).as_posix())

    schemas_txt = (ROOT / "packages/contracts/src/schemas.ts").read_text(encoding="utf-8")
    def_schemas = set(re.findall(r"(?:export\s+)?const\s+([A-Za-z0-9_]+Schema)\b", schemas_txt))
    used_schemas = set(re.findall(r"\b([A-Za-z0-9_]+Schema)\b", schemas_txt)) - {"inputSchema", "outputSchema"}
    undef_schemas = sorted(used_schemas - def_schemas)
    assert not undef_schemas, f"Undefined *Schema references in schemas.ts: {undef_schemas}"

    # Verify zero literal newlines inside .join("...") or pattern: /.../
    for f in all_ts:
        txt = f.read_text(encoding="utf-8")
        rel = f.relative_to(ROOT).as_posix()
        assert not re.search(r'\.join\(\s*"\r?\n', txt), f"Unterminated .join string in {rel}"
        assert not re.search(r"pattern:\s*/[^/\n]*\r?\n", txt), f"Unterminated regex pattern in {rel}"

    assert (ROOT / "apps/web/src/app/icon.svg").exists(), "Missing apps/web/src/app/icon.svg"
    assert not dup_exports, f"Duplicate exports found: {dup_exports}"
    assert not missing_syms, f"Missing imported symbols found: {missing_syms}"
    assert not bad_ec, f"Invalid ERROR_CODES found: {bad_ec}"
    assert not bad_prisma, f"Invalid Prisma delegates found: {bad_prisma}"
    assert not bad_sigs, f"Mismatched function signatures found: {bad_sigs}"
    assert not bad_viol_msg, f"PolicyViolation .message bug found: {bad_viol_msg}"
    assert not bad_tw, f"Tailwind v4-only classes in v3.4 web app: {bad_tw}"
    assert not bad_tsconfigs, f"TS6059 rootDir present in workspace tsconfigs: {bad_tsconfigs}"

    print(f"[PASS] Twiggy Genie zero-bug deep static audit succeeded across {len(all_ts)} TS/TSX files (0 bugs)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
