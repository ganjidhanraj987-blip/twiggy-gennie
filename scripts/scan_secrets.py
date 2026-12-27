#!/usr/bin/env python3
"""
Twiggy Genie — Phase 12 · Step 12.2 Zero-Secret-Leak Repository Scanner.
Guarantees NO real secrets, API keys, private keys, or non-example .env files are
ever tracked or committed to GitHub.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FORBIDDEN_FILENAMES = {
    ".env",
    ".env.local",
    ".env.development",
    ".env.staging",
    ".env.production",
    ".env.test",
    "id_rsa",
    "id_ed25519",
}

SECRET_PATTERNS = [
    ("Google AI / GCP API Key", re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b")),
    ("OpenAI / Anthropic Secret Key", re.compile(r"\bsk-(?:proj-|ant-|live-)?[A-Za-z0-9\-_]{24,}\b")),
    ("Groq API Key", re.compile(r"\bgsk_[A-Za-z0-9]{24,}\b")),
    ("OpenRouter API Key", re.compile(r"\bsk-or-v1-[a-f0-9]{32,}\b")),
    ("GitHub Personal Access Token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36}\b")),
    ("AWS Access Key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("PEM Private Key Block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
]

SKIP_DIRS = {"node_modules", ".git", ".next", "dist", "coverage", "backups", "__pycache__"}
TEXT_EXTS = {
    ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".yml", ".yaml",
    ".md", ".env", ".example", ".sh", ".sql", ".py", ".css", ".prisma", ".txt",
}


def collect_files() -> list[Path]:
    if (ROOT / ".git").exists():
        proc = subprocess.run(
            ["git", "ls-files", "-z"],
            cwd=ROOT,
            capture_output=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            rels = [x for x in proc.stdout.decode("utf-8", errors="replace").split("\0") if x]
            return [ROOT / r for r in sorted(rels) if (ROOT / r).is_file()]
    return [
        p for p in sorted(ROOT.rglob("*"))
        if p.is_file() and not any(part in SKIP_DIRS for part in p.parts)
    ]


def main() -> int:
    findings = []

    for p in collect_files():
        if any(part in SKIP_DIRS for part in p.parts):
            continue

        rel = p.relative_to(ROOT).as_posix()

        # 1. Forbid real .env files in Git (allow *.example templates)
        if p.name in FORBIDDEN_FILENAMES:
            findings.append(f"Forbidden secret file committed: {rel}")
            continue

        # Skip self-definition patterns inside scripts/scan_secrets.py
        if rel == "scripts/scan_secrets.py":
            continue

        if p.suffix not in TEXT_EXTS and not p.name.startswith(".env") and not p.name.startswith("Dockerfile"):
            continue

        try:
            content = p.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        for label, rx in SECRET_PATTERNS:
            for match in rx.finditer(content):
                snippet = match.group(0)
                if any(tok in snippet.lower() for tok in ("example", "replace", "dummy", "placeholder")):
                    continue
                findings.append(f"{label} detected in {rel}: {snippet[:12]}...")

    if findings:
        print("[FAIL] Secret leak(s) detected in repository:")
        for f in findings:
            print(f"  - {f}")
        return 1

    print("[PASS] Twiggy Genie zero-secret-leak scan succeeded (0 secrets committed)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
