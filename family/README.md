# Share a reviewed branch

The home page offers a fictional starter kit. On a hosted, passphrase-protected archive with intake enabled it also offers **Ask for a copy** and **Get help with my branch**. These arrive as private document submissions without attachments. [Set up the site and retrieve submissions](../README.md#2-put-it-on-cloudflare-pages). Keep contact information out of the tree.

Confirm the recipient through a known family channel. A shared passphrase and the tree’s viewer selection tell you nothing about permission to send a copy. Agree on the starting person, audience, scope and any restrictions. Discuss private hosting and how corrections or removals will work before combining trees.

## Make an offline copy

1. Place a reviewed, media-free Found `family-passcode` published bundle in `.local-data/published-bundle.json`. Keep the original unchanged. Never use a private archive, a full owner backup or an inbox receipt as the handout.
2. Create `.local-data/branch-plan.json`. Match the archive ID to that bundle. Use the bundle’s IDs, with the starting person first. Here is a fictional selection.

```json
{
  "archiveId": "practice",
  "people": ["child", "parent"],
  "livingApproved": ["child"],
  "links": ["parent-child"],
  "vitals": ["parent"],
  "biographies": [],
  "stories": [],
  "sources": []
}
```

3. Include each approved person and link explicitly. Withheld profiles are excluded. Obtain permission for every living person, including children. Names, recorded sex and evidence grades are included. Vitals and biographies take person IDs. Vitals include available birth and death dates and places together. Stories and sources take their own IDs. Review the full text and omit items mentioning anyone outside the agreement.
4. Run `bun family/branch-copy.mjs` in a private terminal. Read the entire preview. Check every date, link, story and citation. The review code covers the exact output and UTC date. Run `bun family/branch-copy.mjs --approve=CODE` only after approval. It writes three files in a dated folder under `.local-data`. Nothing is transmitted.
5. Test `tree.ged` in the recipient’s genealogy app before delivery. The file uses separate parent records to avoid implying a marriage. Some apps display only one parent or treat tentative links as certain. Check `Read me.txt` and `branch.json` for grades, partnership details, disputed links and selected context. The JSON is a companion for reading, not a Found import. Send all three files together privately. Record who received the copy and what was agreed.

Run `bun test apps/web/test/branch-copy.test.mjs` to exercise the exporter against fictional data.
