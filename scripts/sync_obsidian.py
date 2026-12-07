#!/usr/bin/env python3
"""Cross-platform Python Obsidian Vault Scanner (stdlib only, atomic write)."""

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import quote

ROOT_DIR = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT_DIR / "config" / "portal.config.json"
OUT_PATH = ROOT_DIR / "data" / "obsidian.json"


def match_thread(text: str, keyword_map: dict) -> str:
    lower = text.lower()
    for thread_id, keywords in (keyword_map or {}).items():
        for kw in keywords:
            if str(kw).lower() in lower:
                return thread_id
    return ""


def main() -> None:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    obs_cfg = cfg.get("obsidian", {})
    vault_path = Path(obs_cfg.get("vaultPath", "")).expanduser()
    vault_name = obs_cfg.get("vaultName") or vault_path.name
    max_notes = int(obs_cfg.get("maxNotes", 40))
    exclude = set(obs_cfg.get("excludeFolders", []))
    thread_keywords = obs_cfg.get("threadKeywords", {})

    if not vault_path.exists():
        print(f"[OBSIDIAN] Vault path not found ({vault_path}). Keeping existing data/obsidian.json.")
        return

    all_files = [
        md for md in vault_path.rglob("*.md")
        if not any(part in exclude for part in md.relative_to(vault_path).parts)
    ]

    now = datetime.now(timezone.utc).astimezone()
    updated_today = sum(
        1 for f in all_files
        if datetime.fromtimestamp(f.stat().st_mtime, tz=now.tzinfo).date() == now.date()
    )

    all_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    items = []
    open_tasks_total = 0

    for f in all_files[:max_notes]:
        try:
            raw = f.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue

        rel_path = f.relative_to(vault_path).as_posix()
        folder = f.relative_to(vault_path).parent.as_posix()
        if folder == ".":
            folder = "Root"

        lines = raw.splitlines()
        title = f.stem
        for line in lines:
            m = re.match(r"^\s*#\s+(.+)$", line)
            if m:
                title = m.group(1).strip()
                break

        body = re.sub(r"^---\r?\n.*?\r?\n---\r?\n?", "", raw, flags=re.S)
        plain_lines = [ln.strip() for ln in body.splitlines() if ln.strip() and not ln.strip().startswith("#")]
        summary = " ".join(plain_lines[:2]).strip()
        summary = (summary[:160] + "...") if len(summary) > 160 else (summary or "（無文字摘要）")
        excerpt = (body.strip()[:1200] + "\n...") if len(body.strip()) > 1200 else body.strip()

        tags = list(dict.fromkeys(re.findall(r"(?<!\w)#([\w\-/\u4e00-\u9fff]+)", raw)))[:6]
        wiki_links = list(dict.fromkeys(
            m.strip() for m in re.findall(r"\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]", raw) if m.strip()
        ))[:12]

        tasks = []
        for line in lines:
            tm = re.match(r"^\s*[-*]\s+\[([ xX])\]\s+(.+)$", line)
            if tm:
                done = tm.group(1) != " "
                if not done:
                    open_tasks_total += 1
                tasks.append({"text": tm.group(2).strip(), "done": done})
                if len(tasks) >= 10:
                    break

        mtime_iso = datetime.fromtimestamp(f.stat().st_mtime, tz=now.tzinfo).isoformat(timespec="seconds")
        short_hash = hashlib.sha256(rel_path.encode("utf-8")).hexdigest()[:8]
        rel_no_ext = re.sub(r"\.md$", "", rel_path)
        obs_url = f"obsidian://open?vault={quote(vault_name)}&file={quote(rel_no_ext)}"

        items.append({
            "id": f"obs-{short_hash}",
            "title": title,
            "folder": folder,
            "updatedAt": mtime_iso,
            "summary": summary,
            "content": excerpt,
            "tags": tags,
            "wikiLinks": wiki_links,
            "thread": match_thread(f"{title} {rel_path} {' '.join(tags)} {summary}", thread_keywords),
            "pinned": ("pinned" in tags or "置頂" in tags),
            "tasks": tasks,
            "url": obs_url,
        })

    payload = {
        "source": "obsidian",
        "updatedAt": now.isoformat(timespec="seconds"),
        "status": "ok",
        "vaultName": vault_name,
        "stats": {"totalNotes": len(all_files), "openTasks": open_tasks_total, "updatedToday": updated_today},
        "items": items,
    }

    tmp_path = OUT_PATH.with_suffix(".json.tmp")
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp_path.replace(OUT_PATH)
    print(f"[OBSIDIAN] Synced {len(items)} notes (total: {len(all_files)}, open tasks: {open_tasks_total})")


if __name__ == "__main__":
    main()
