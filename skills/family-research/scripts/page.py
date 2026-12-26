"""Verify a saved private page without writing to it."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image


def inspect(path):
    with Image.open(path) as img:
        info = {"file": path.name, "width": img.width, "height": img.height, "format": img.format}
        img.verify()
    with Image.open(path) as img:
        img.load()
    with path.open("rb") as f:
        info["sha256"] = hashlib.file_digest(f, "sha256").hexdigest()
    return info


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--sha256", help="Expected digest from a saved index")
    args = parser.parse_args()
    item = inspect(args.file)
    print(json.dumps(item, ensure_ascii=False))
    if args.sha256 and item["sha256"] != args.sha256.lower():
        raise SystemExit("Digest mismatch. Retain both copies for review.")
