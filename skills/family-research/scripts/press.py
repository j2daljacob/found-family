"""Find and verify private Newspapers.com files in a record index. Never fetch remotely."""
import argparse
import csv
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from page import inspect
from case import fold


def audit(index, terms, verify):
    folder = index.parent.resolve()
    images, hashes = {}, {}
    seen = failed = verified = 0
    with index.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not {"Source", "File", "SHA256", "Record", "Citation"} <= set(reader.fieldnames or ()):
            raise ValueError("Expected Record-index.csv with record, source, file, citation and SHA256")
        for row in reader:
            url = urlsplit(row["Source"])
            if not re.fullmatch(r"(?:[\w-]+\.)*newspapers\.com", url.hostname or ""):
                continue
            text = fold(" ".join(row.values()))
            if not all(fold(term) in text for term in terms):
                continue
            seen += 1
            record = row["Record"]
            result = dict(record=record, citation=row["Citation"], file=row["File"])
            match = re.match(r"/(image|clipping)/(\d+)(?:/|$)", url.path)
            if match:
                key = "/".join(match.groups())
                result["publisher_id"] = key
                if key in images:
                    result["same_publisher_id_as"] = images[key]
                images.setdefault(key, record)
            digest = row["SHA256"].lower()
            if digest:
                if digest in hashes:
                    result["same_index_hash_as"] = hashes[digest]
                hashes.setdefault(digest, record)
            if verify:
                path = (folder / row["File"]).resolve()
                try:
                    if not path.is_relative_to(folder) or not path.is_file():
                        raise ValueError("Missing file or outside the collection")
                    details = inspect(path)
                    result["image"] = details
                    if details["sha256"] != digest:
                        raise ValueError("Digest missing or inconsistent")
                    verified += 1
                except (OSError, ValueError, SyntaxError) as error:
                    failed += 1
                    result["error"] = str(error)
            print(json.dumps(result, ensure_ascii=False))
    print(f"Matched {seen}, verified {verified}, failed {failed}. Check edition and content visually.")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("index", type=Path)
    parser.add_argument("terms", nargs="*")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    audit(args.index, args.terms, args.verify)
