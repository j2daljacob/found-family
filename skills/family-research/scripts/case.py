"""Private family case journal. Local I/O only. Python 3.11+."""
import argparse
import csv
import datetime as dt
import json
from pathlib import Path
import re
import unicodedata
import uuid

ROUTES = json.loads((Path(__file__).resolve().parents[1] / "references/routes.json").read_text())
STATES = ("examined", "lead", "no-hit", "blocked", "skipped", "pending")


def required(value):
    if not value.strip():
        raise argparse.ArgumentTypeError("Supply a nonempty value")
    return value.strip()


def slug(value):
    if not re.fullmatch("[a-z0-9][a-z0-9-]{0,79}", value):
        raise argparse.ArgumentTypeError("Use a short lowercase case slug")
    return value


def save(folder, payload):
    now = dt.datetime.now(dt.timezone.utc)
    payload = {"utc": now.isoformat(), **payload}
    file = folder / (now.strftime("%Y%m%dT%H%M%S%f") + "-" + uuid.uuid4().hex + ".json")
    with file.open("x", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
        f.write("\n")


def read(folder):
    files = sorted(folder.glob("*.json"))
    if not files or any(f.is_symlink() for f in files):
        raise ValueError("Case unavailable. Run list first.")
    rows = [json.loads(f.read_text(encoding="utf-8")) for f in files]
    if rows[0]["action"] != "open":
        raise ValueError("Missing opening entry. Check sync before proceeding.")
    return rows


def plan(rows):
    # Rebuild on every resume. Historic group entries never credit a new provider.
    regions = dict.fromkeys(region for row in rows if row["action"] in ("open", "add-region")
                            for region in row["regions"])
    sources = dict(ROUTES["all"])
    later = {key: sources.pop(key) for key in
             ("newspapers", "local-press", "military", "directories", "migration", "original")}
    for region in regions:
        sources.update(ROUTES[region])
    sources.update(later)
    return sources


def next_checks(sources, by_source):
    pending = [name for name in dict.fromkeys([*sources, *by_source])
               if by_source.get(name, {}).get("state", "pending") == "pending"]
    leads = [name for name, row in by_source.items() if row["state"] == "lead"]
    return pending, leads


def audit(rows, sources):
    by_source = {r["source"]: r for r in rows if r["action"] == "log"}
    missing, _ = next_checks(sources, by_source)
    outside = any(r["source"] != "local" and r["state"] in ("examined", "lead", "no-hit")
                  for r in by_source.values())
    if by_source.get("local", {}).get("state") not in ("examined", "no-hit"):
        missing.append("local review incomplete")
    if not outside:
        missing.append("no external source successfully checked")
    return by_source, missing


def fold(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.casefold())
                   if not 0x300 <= ord(c) <= 0x36f)


def search(root, branch, terms, limit):
    """Search branch-specific evidence ledgers. Context snippets are leads only."""
    base = root / "research"
    directory = root / "research" / branch
    paths = [root / (branch + ".md")]
    if directory.is_dir():
        paths += sorted(path for path in directory.rglob("*")
                        if path.is_file() and path.suffix.lower() in (".md", ".txt", ".json", ".csv"))
    paths = [path for path in paths if path.is_file() and path.resolve() == path]
    if not paths:
        raise ValueError("No readable branch notes or indexes. Check the branch slug and project path.")
    needles = [fold(term) for term in terms]
    for file in paths:
        try:
            with file.open(encoding="utf-8-sig", newline="") as handle:
                if file.suffix == ".csv":
                    items = (json.dumps(item, ensure_ascii=False) for item in csv.DictReader(handle))
                elif file.suffix == ".json":
                    data = json.load(handle)
                    entries = data.get("entries", [data]) if isinstance(data, dict) else data
                    items = (json.dumps(item, ensure_ascii=False) for item in entries)
                else:
                    items = handle
                hits = total = 0
                for total, row in enumerate(items, 1):
                    text = fold(row)
                    if all(needle in text for needle in needles):
                        hits += 1
                        if hits <= limit:
                            print(f"{file.relative_to(root)} [{total}] {row.strip()}")
                print(f"Read {file.relative_to(root)} — {hits}/{total} matched")
        except (OSError, ValueError, csv.Error) as error:
            print("UNREAD", file, error)
    print("Selected local indexes only. Consult the current branch note and source images.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, required=True, help="Private project with a research directory")
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("list")
    find = sub.add_parser("find")
    find.add_argument("branch", type=slug)
    find.add_argument("terms", nargs="+", type=required)
    find.add_argument("--limit", type=int, default=4, help="Matches per file")
    commands = {}
    for action in ("open", "add-region", "resume", "log", "check", "checkpoint"):
        commands[action] = sub.add_parser(action)
        commands[action].add_argument("case", type=slug)
    begin = commands["open"]
    begin.add_argument("branch", type=slug)
    begin.add_argument("question", type=required)
    for command in (begin, commands["add-region"]):
        command.add_argument("regions", nargs="+", choices=sorted(set(ROUTES) - {"all"}))
    commands["check"].add_argument("--strict", action="store_true",
                                    help="Also fail for blocked, skipped or lead-only checks")
    log = commands["log"]
    log.add_argument("source", type=slug)
    log.add_argument("state", choices=STATES)
    log.add_argument("scope", type=required, help="Repository, query, variants, place and dates, or skip rationale")
    log.add_argument("finding", type=required, help="Reading, limits, conflict or access barrier")
    log.add_argument("--locator", type=required, help="Stable URL, file, call number or search location")
    log.add_argument("--origin", type=required, help="Shared underlying entry or notice identifier")
    end = commands["checkpoint"]
    end.add_argument("conclusion", type=required)
    end.add_argument("next", type=required)
    args = parser.parse_args()
    root = args.project.expanduser().resolve()
    if not (root / "research").is_dir() or (root / "research").is_symlink():
        raise ValueError("No family research directory here.")
    if args.action == "find":
        return search(root, args.branch, args.terms, args.limit)
    base = root / "research" / "_cases"
    if base.resolve() != base:
        raise ValueError("Unexpected linked research directory.")
    if args.action == "list":
        for folder in sorted(base.glob("*")):
            if folder.is_dir() and not folder.is_symlink():
                rows = read(folder)
                print(folder.name, rows[0]["branch"], rows[0]["question"], rows[-1]["utc"], rows[-1].get("next", "see resume"))
        return
    folder = base / args.case
    if folder.is_symlink():
        raise ValueError("Unexpected linked case.")
    event = {key: value for key, value in vars(args).items() if key not in ("project", "case")}
    if args.action == "open":
        folder.mkdir(parents=True, exist_ok=False)
        save(folder, event)
    rows = read(folder)
    if args.action == "add-region":
        known = {region for row in rows for region in row.get("regions", [])}
        event["regions"] = [region for region in dict.fromkeys(args.regions) if region not in known]
        if event["regions"]:
            save(folder, event)
            rows.append(event)
    sources = plan(rows)
    if args.action == "log":
        if args.state not in ("skipped", "pending") and not args.locator:
            raise ValueError("Supply --locator for every attempted check")
        if args.state in ("examined", "lead") and not args.origin:
            raise ValueError("Supply --origin to group copies of the same evidence")
        save(folder, event)
        return
    by_source, missing = audit(rows, sources)
    pending, leads = next_checks(sources, by_source)
    blocked = [name for name, row in by_source.items() if row["state"] == "blocked"]
    skipped = [name for name, row in by_source.items() if row["state"] == "skipped"]
    if args.action == "checkpoint":
        save(folder, dict(event, outstanding=missing, blocked=blocked, skipped=skipped, leads=leads))
    if args.action == "resume":
        for row in rows:
            print(json.dumps(row, ensure_ascii=False))
        checkpoint = next((row for row in reversed(rows) if row["action"] == "checkpoint"), None)
        if checkpoint:
            print("Last proposed next step", checkpoint["next"])
    print(folder.name, rows[0]["branch"], rows[0]["question"])
    for name in dict.fromkeys([*sources, *by_source]):
        print(name, by_source.get(name, {}).get("state", "pending"), sources.get(name, "additional route"))
    groups = {}
    for row in rows:
        if row.get("origin"):
            groups.setdefault(row["origin"], []).append(row["source"])
    for origin, copies in groups.items():
        if len(copies) > 1:
            print("Same origin, count once", origin, copies)
    for label, names in (("Pending searches", pending), ("Unverified leads", leads),
                         ("Blocked", blocked), ("Skipped", skipped)):
        if names:
            print(label, ", ".join(names))
    if pending:
        print("Next pending source", pending[0])
    elif leads:
        print("Follow up lead", leads[0])
    print("Outstanding", missing or "all sources accounted for. Review access limits and evidence separately.")
    if args.action == "check" and (missing or (args.strict and (blocked or skipped or leads))):
        raise SystemExit(2)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError) as error:
        raise SystemExit(str(error)) from error
