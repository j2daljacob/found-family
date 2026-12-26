# Start your own family archive

A shared family tree may cover just one side of your family. Your own tree can start with you and follow both sides of your family. You can do that without starting a website.

## Inside this kit

Try importing `example.ged` into an empty practice tree. It contains only fictional people. Keep your real tree separate. Open `research-log.csv` in a spreadsheet and make a row for each search. If you use an AI assistant, give it the instructions in `skills/family-research/SKILL.md` and a question you want to investigate. Check what you are allowed to share before attaching anything.

The complete [research skill](https://github.com/j2daljacob/found-family/tree/master/skills/family-research) is included in this kit. Keep the whole folder together. See `skills/family-research/references/cases.md` for a practice search and optional tools for checking saved newspaper images. You can use the guide and spreadsheet without installing anything.

## Choose where to begin

If a relative invited you to a hosted family site, these choices may be available there. You can also start from scratch with the steps below.

**I have a memory or correction.** Open the relevant person in the shared tree. Use **Suggest relative** to add a connection or **Contribute document** to send a story, even without an attachment. Tell us where the information came from and who may see it. We review suggestions before adding them.

**I want help with another side of my family.** Choose **Start your own family tree → Get help with my branch** on the family homepage. Start with the person who connects the two sides and a sentence about what you want to explore. We can discuss who should see the new branch and whether we can help host it. You can keep researching privately either way.

**I want my own copy.** Choose **Start your own family tree → Ask for a copy** on the family homepage. Mention your starting person and whether you want just direct ancestors or also their siblings and families. We can review what can be included. Your copy is a snapshot. Changes you make stay in your own tree unless you send them back.

## Build both sides of your tree

1. Keep the dated original file unchanged in a private folder. A GEDCOM file ends in `.ged` and carries basic family tree information. It can contain readable personal details. Keep it out of public repositories and group chats.
2. If your copy includes **Read me.txt** and **branch.json**, keep them with the tree. They preserve the evidence for each link and any approved stories. Your app may show parents separately, hide a parent or treat a likely connection as proven. Check the relationship list.
3. Import it into a new, empty tree in a genealogy application that supports GEDCOM. Check the names, parent links and dates against the records. If you have an existing tree, back it up and compare before merging.
4. Find yourself and your parents. For example, if your father’s family is already there, check whether your mother already has a profile. Add her parents to that profile. If she is missing, add her once and connect her to you first.
5. Save the source of each new detail. Keep photographs, scans, stories, permissions and unresolved questions alongside the tree. Keep a full backup in your app’s own format as well as an exchange copy.
6. Decide what you want to share. A story can stay within your immediate family. Send corrections about shared ancestors back separately so we can check them together.

## Research one question at a time

Record each source separately. A UK census search on Ancestry still leaves Findmypast and British Newspaper Archive to consider. Use the source IDs in `skills/family-research/references/routes.json`. Mark each search as `pending`, `examined`, `lead`, `no-hit`, `blocked` or `skipped`. Record the reason for any gap and reuse one origin ID for copies of the same record. The assistant can use authorized access. The kit supplies no subscriptions.

When a place comes to light, add its region right away. On your next visit, ask the assistant to “keep investigating” and use the last checkpoint to choose the next search.

Try asking an older relative, “Where did your parents live when they first married?” Write down their words, the date and whether you may share the answer. Then look for an independent record such as a parish entry or a newspaper announcement.

Our research workflow borrows from [Genealogy Harness](https://github.com/grod220/genealogy-harness) for tracking searches and [Genealogy Research](https://github.com/sliday/genealogy-research) for reading scans and comparing evidence. Neither is required. Adapt the checklist to the place, language and records that matter to you.

- Search different spellings, house names and nearby places. Check local newspapers, relevant church or civil registers, FamilySearch and Ancestry where available.
- Keep the full page and its reference when allowed. Count a reprinted notice once. Record a blocked collection separately from a search that found no matches.
- Keep uncertain relationships as questions. An imported label alone cannot prove a relationship.

## Optional website for your family

[Found Family](https://github.com/j2daljacob/found-family#readme) is our open-source fork of [Found](https://github.com/0xBreadguy/found). It includes the color-coded fan chart, tools for sharing a reviewed branch and the family research skill. You supply your own records and access settings. Keep editing your tree in your genealogy app.

For someone comfortable with Git and Bun, start with Found’s fictional example on your own computer.

```sh
git clone https://github.com/j2daljacob/found-family.git
cd found-family
bun install --frozen-lockfile
bun run dev
```

Open the local address shown in the terminal and try **Open local tree**. The viewer may show living people as protected relatives even when the original file contains their names. Keep the original file.

For a hosted copy, follow [Found’s family site instructions](https://github.com/j2daljacob/found-family#2-put-it-on-cloudflare-pages). Use a separate project, access settings and credentials. Test with fictional records first. Check that a signed-out visitor cannot retrieve the tree or attached files. Review permission for each living person and item before sharing. Keep your family files separate from GitHub.
