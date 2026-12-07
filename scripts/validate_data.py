#!/usr/bin/env python3
"""Cross-platform JSON Contract Validator (stdlib only)."""

import json
from pathlib import Path
import sys

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CONTRACTS = [
    ("obsidian.json", "obsidian", ["id", "title", "updatedAt", "summary"]),
    ("email.json", "email", ["id", "subject", "sender", "receivedAt", "summary"]),
    ("teams.json", "teams", ["id", "channel", "sender", "timestamp", "summary"]),
    ("links.json", "links", []),
    ("brain.json", "brain", []),
]


def main() -> int:
    has_err = False
    for fname, expected_source, item_keys in CONTRACTS:
        fpath = DATA_DIR / fname
        print(f"Checking {fname} ...")
        if not fpath.exists():
            print(f"  [FAIL] Missing file: {fpath}")
            has_err = True
            continue
        try:
            data = json.loads(fpath.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"  [FAIL] Invalid JSON: {exc}")
            has_err = True
            continue

        for top_key in ("source", "updatedAt", "status"):
            if top_key not in data:
                print(f"  [FAIL] Missing top-level key: {top_key}")
                has_err = True

        if data.get("source") != expected_source:
            print(f"  [FAIL] source must be '{expected_source}', got '{data.get('source')}'")
            has_err = True

        if expected_source == "links":
            if not isinstance(data.get("categories"), list):
                print("  [FAIL] 'categories' must be an array")
                has_err = True
            else:
                print(f"  [OK] Validated {len(data['categories'])} categories.")
        elif expected_source == "brain":
            for k in ("headline", "priorities"):
                if k not in data:
                    print(f"  [FAIL] Missing brain key: '{k}'")
                    has_err = True
            print("  [OK] Validated AI Brain briefing.")
        else:
            items = data.get("items")
            if not isinstance(items, list):
                print("  [FAIL] 'items' must be an array")
                has_err = True
                continue
            for idx, item in enumerate(items):
                for key in item_keys:
                    if key not in item:
                        print(f"  [FAIL] items[{idx}] missing key '{key}'")
                        has_err = True
            print(f"  [OK] Validated {len(items)} items.")

    if has_err:
        print("\nVALIDATION FAILED.")
        return 1
    print("\nALL DATA CONTRACTS PASSED!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
