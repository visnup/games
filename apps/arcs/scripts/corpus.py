# /// script
# dependencies = ["pyyaml"]
# ///
"""Writes rules/corpus.md: the user's rulings, the numbered rules, the rules FAQ and every card with its errata and FAQ, for `docs/ruling.md`.

uv run scripts/corpus.py
"""

import re
import subprocess
from pathlib import Path

import yaml

ARCS = Path(__file__).resolve().parent.parent
CARDS = ARCS / "../../../buriedgiantstudios/cards/content"
SETS = [("The base game", "arcsbasegame"), ("Leaders & Lore", "leaders-lore"), ("The Blighted Reach", "blightedreach")]


def clean(text: str) -> str:
    text = re.sub(r"\$link:([^$]+)\$", r"\1", text or "")
    return re.sub(r"\n[ \t]+\n", "\n\n", text).strip()


def commit(path: Path) -> str:
    return subprocess.run(["git", "-C", str(path), "log", "-1", "--format=%h %cs"], capture_output=True, text=True).stdout.strip()


def rulings() -> list[str]:
    """The lists the user confirmed or ruled, under the section they're in. Readings nobody confirmed stay out."""
    out, section, keep = [], "", False
    for line in (ARCS / "RULINGS.md").read_text().splitlines():
        if line.startswith("## "):
            section, keep = line[3:], line.startswith("## The user's rulings")
            if keep:
                out += ["", f"### {section}", ""]
        elif re.match(r"The user (confirmed|ruled)", line):
            keep = True
            out += ["", f"### {section}: {line}", ""]
        elif line.startswith(("- ", "  ")) and keep:
            out.append(line)
        elif line.strip():
            keep = False
    return out


def rules(nodes: list, prefix: str, depth: int) -> list[str]:
    out = []
    for i, node in enumerate(nodes, 1):
        n = f"{prefix}{i}"
        out.append(f"{'#' * min(depth, 6)} {n} {re.sub(r'\s*#.*$', '', node['name'])}")
        for key in ("pretext", "text"):
            if node.get(key):
                out += ["", clean(node[key])]
        out.append("")
        out += rules(node.get("children", []) or [], f"{n}.", depth + 1)
    return out


def notes(kind: str) -> dict[str, list[str]]:
    """Each card's errata or FAQ, by the name or id its block names."""
    by: dict[str, list[str]] = {}
    for block in yaml.safe_load((CARDS / f"{kind}/arcs/en-US.yml").read_text()):
        key = block["card"]
        for e in block[kind]:
            by.setdefault(key, []).append(f"- Q: {clean(e['q'])}\n  A: {clean(e['a'])}" if kind == "faq" else f"- {clean(e['text'])}")
    return by


def cards() -> list[str]:
    errata, faq = notes("errata"), notes("faq")
    out = []
    for title, name in SETS:
        out += [f"## {title}", ""]
        groups: dict[tuple, list[dict]] = {}
        for c in yaml.safe_load((CARDS / f"card-data/arcs/en-US/{name}.yml").read_text()):
            groups.setdefault((c.get("name"), clean(c.get("text", "")), tuple(c.get("tags") or [])), []).append(c)
        for (card, text, tags), copies in groups.items():
            ids = [c["id"] for c in copies]
            out.append(f"### {card} ({', '.join(i.removeprefix('ARCS-') for i in ids)})")
            out.append(f"Type: {', '.join(t for t in tags if t != title.removeprefix('The '))}")
            meta = copies[0].get("meta") or {}
            if meta:
                out.append(", ".join(f"{k.capitalize()}: {v}" for k, v in meta.items()))
            flip = copies[0].get("flipSide")
            if flip:
                out.append(f"Flip side: {flip.removeprefix('ARCS-')}")
            out += ["", text, ""]
            for label, by in (("Errata", errata), ("FAQ", faq)):
                found = [x for key in [card, *ids] for x in by.get(key, [])]
                if found:
                    out += [f"{label}:", *found, ""]
    return out


def main():
    rulebook = yaml.safe_load((ARCS / "rules/rules.yml").read_text())
    lines = [
        "# The texts of Arcs",
        "",
        f"Made by `scripts/corpus.py` from the rules library at {commit(ARCS / 'rules')}, ",
        f"the cards repo at {commit(CARDS)} and `RULINGS.md`.",
        "",
        "# The user's rulings",
        *rulings(),
        "",
        "# The rules",
        "",
        *rules(rulebook, "", 2),
        "# The rules FAQ",
        "",
    ]
    for e in yaml.safe_load((ARCS / "rules/faq.yml").read_text()):
        lines += [f"- Q: {clean(e['q'])}", f"  A: {clean(e['a'])}", f"  Rules: {', '.join(e.get('rules', []))}", ""]
    lines += ["# The cards", "", "Each card lists its errata and FAQ under it.", "", *cards()]
    (ARCS / "rules/corpus.md").write_text("\n".join(lines) + "\n")


main()
