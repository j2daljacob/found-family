"""Offline regression checks. Uses only generated records and temporary directories."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


class Research(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.project = Path(temp.name)
        (self.project / "research").mkdir()

    def run_tool(self, script, *args, status=0):
        command = [sys.executable, "-B", ROOT / script, *args]
        result = subprocess.run(command, cwd=self.project, text=True, capture_output=True)
        self.assertEqual(result.returncode, status, result.stderr + result.stdout)
        return result.stdout

    def case(self, *args, **kwargs):
        return self.run_tool("scripts/case.py", "--project", self.project, *args, **kwargs)

    def test_branch_scope(self):
        (self.project / "north.md").write_text("Léon in Montréal")
        (self.project / "south.md").write_text("Leon in Montreal, unrelated")
        found = self.case("find", "north", "leon", "montreal")
        self.assertIn("Montréal", found)
        self.assertNotIn("unrelated", found)
        self.case("open", "../bad", "south", "Whose?", "kerala", status=2)
        report = self.case("open", "example", "south", "Which house?", "kerala")
        self.assertIn("kerala-public", report)
        self.assertNotIn("irish-civil", report)

    def test_resume_and_coverage(self):
        self.case("open", "test", "north", "Who?", "ireland", "canada")
        self.case("open", "test", "south", "Unrelated", "kerala", status=1)
        self.case("log", "test", "ancestry", "lead", "query", "index", status=1)
        self.case("log", "test", "local", "examined", "notice", "address", "--locator", "item1", "--origin", "notice1")
        self.case("log", "test", "newspapers", "blocked", "1911", "login", "--locator", "issue1")
        self.case("checkpoint", "test", "Disputed", "Compare occupations")
        result = self.case("resume", "test")
        for term in ("Compare occupations", "newspapers blocked", "irish-civil pending", "canadian-records pending"):
            self.assertIn(term, result)
        self.assertIn("no external source", self.case("check", "test", status=2))
        self.case("log", "test", "ancestry", "lead", "query", "index", "--locator", "page1", "--origin", "notice1")
        self.assertIn("Same origin", self.case("check", "test", status=2))
        routes = json.loads((ROOT / "references/routes.json").read_text())
        for region in ("all", "ireland", "canada"):
            for key in routes[region]:
                if key not in {"local", "ancestry", "newspapers"}:
                    self.case("log", "test", key, "skipped", "outside brief", "defer")
        self.case("check", "test")

    def test_press(self):
        path = self.project / "page.jpg"
        Image.new("RGB", (200, 100)).save(path)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        index = self.project / "Record-index.csv"
        with index.open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.writer(f)
            writer.writerow(["Record", "Citation", "File", "SHA256", "Source"])
            for n in range(2):
                writer.writerow([n, "Montréal", path.name, digest, "https://www.newspapers.com/image/123/"])
        result = self.run_tool("scripts/press.py", index, "Montreal", "--verify")
        self.assertIn("same_publisher_id_as", result)
        self.assertIn("verified 2", result)
        self.run_tool("scripts/page.py", path, "--sha256", digest)
        Image.new("RGB", (100, 100)).save(path)
        self.run_tool("scripts/press.py", index, "--verify", status=1)


if __name__ == "__main__":
    unittest.main()
