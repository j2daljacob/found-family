# A private research notebook

These optional tools work with local files. They never sign in to an archive or contact a relative. You can instead keep a spreadsheet and use the same research checklist.

## Start with a fictional case

Use Python 3.11 or later. Run the examples from the root of the repository or the unzipped starter kit. If you install the skill separately, adjust the path to the scripts. Use an empty folder for practice. Keep your own notebook outside any public repository, web folder or shared drive.

```sh
project="$HOME/family-practice"
mkdir -p "$project/research/north"
tool=skills/family-research/scripts/case.py
printf '%s\n' 'Ada Example appears with Mina in a family letter.' > "$project/north.md"
python3 "$tool" --project "$project" open letter north "How are Ada and Mina related?" uk
python3 "$tool" --project "$project" find north ada mina
python3 "$tool" --project "$project" log letter local examined "Read the letter" "Both names, no relationship" --locator north.md --origin letter-1
python3 "$tool" --project "$project" checkpoint letter "Relationship unconfirmed" "Check household and birth records"
python3 "$tool" --project "$project" resume letter
```

The branch name and case name are short lowercase identifiers. A branch can have many cases. Use a unique case name across the project. Search reads `north.md` and text, Markdown, CSV and JSON files under `research/north/`. Replace `north` with your branch. It matches all terms on one line or record, ignoring case and accents. A missing index or unreadable file leaves a gap.

## Continue a search

- Use `list` to see your cases and `resume CASE` to review the full log, copies of the same evidence and pending checks. Files are kept under `research/_cases/`. Each action adds a new entry.
- Choose one or more regions when opening a case. See [the route list](routes.json) for available regions and the checks used for every case. Use `other` to investigate a new jurisdiction.
- Use `log CASE SOURCE STATE SCOPE FINDING`. Choose `examined`, `lead`, `no-hit`, `blocked`, `skipped` or `pending`. Include `--locator` for attempted checks. Include `--origin` for leads and readings, reusing the same origin for copies of one document. Give a concrete reason when skipping a source.

## Reading the source checklist

Open a case with all known regions. For an existing case, use `add-region CASE ireland` to add Irish records while keeping earlier searches. Run `resume CASE` to see the current checklist, previous evidence and last proposed step. Newly introduced providers appear as pending on older cases. An older grouped entry stays in the history. Only log a provider retroactively if the earlier evidence actually identifies the search and its scope.

For a UK case, `uk-census` and `findmypast` are separate. If you inspected a census image on Findmypast, log both with the same origin. An Ancestry census search alone leaves Findmypast open. Record `british-newspaper-archive` separately even if the same issue was on another service. Reuse the underlying notice ID for copies.

Use `check CASE` to find unaccounted work. Exit code 2 indicates outstanding checks, missing local review or no successful external search. The report lists leads, access barriers and justified skips separately. Use `check CASE --strict` to flag those as well. A strict check can stay open for a legitimate reason. Preserve that reason. Each source shows its latest status and the full history stays in the journal. The next pending source is a suggestion. Prefer a more decisive lookup when one is available.

The tools track your research. They do not sign in to providers or run subscription searches automatically. Without Python, use the same source IDs, states and locators in a private spreadsheet.

## Check newspaper images

The optional image tools require Pillow. In a Python virtual environment run `python3 -m pip install Pillow`. Keep a private CSV with columns `Record,Citation,File,SHA256,Source`. Use a relative image filename and the original Newspapers.com URL as Source. Keep source images and dates with the index.

```sh
python3 skills/family-research/scripts/page.py "$project/research/north/page.jpg"
python3 skills/family-research/scripts/press.py "$project/research/north/Record-index.csv" Example --verify
```

The first command reports dimensions and a SHA-256 digest. Save the digest when first indexing a file. The second checks saved images against those digests and flags repeated publisher IDs or hashes. Read the page visually and check the issue, date and column. A matching checksum verifies the file only.
