// Offline owner utility. No intake field, browser identity or viewer preference grants access.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { validatePublishedBundle } from "../packages/core/src/privacy.ts";

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function select(rows, ids) {
  check(Array.isArray(ids) && new Set(ids).size === ids.length, "Expected an explicit list of unique IDs");
  const byId = new Map(rows.map(row => [row.id, row]));
  return ids.map(id => {
    check(byId.has(id), "Unknown or out-of-scope ID. Check the current reader edition.");
    return byId.get(id);
  });
}

export function prepare(data, plan) {
  check(data.kind === "published-bundle" && data.archiveId && data.archiveId === plan.archiveId &&
    data.projectionMode === "family-passcode" && !data.media.length, "Expected the media-free family reader");
  const chosen = select(data.people, plan.people);
  check(chosen.length, "Select the starting person first");
  const living = select(chosen, plan.livingApproved);
  const vitals = select(chosen, plan.vitals);
  const bios = select(chosen, plan.biographies);
  const ref = id => {
    const index = chosen.findIndex(p => p.id === id);
    check(index !== -1, "A record refers to a person outside the selection");
    return "I" + (index + 1);
  };
  const people = chosen.map(p => {
    check(p.isLiving === false || living.includes(p), "Explicit approval needed for each presumed living person");
    check(!p.isRedactedPlaceholder, "Withheld profiles cannot be exported");
    const person = { id: ref(p.id), name: p.displayName, sex: p.sex, evidence: p.epistemic };
    if (bios.includes(p)) person.biography = p.summary;
    if (vitals.includes(p)) {
      for (const kind of ["birth", "death"]) {
        const date = p[kind]?.raw;
        const placeId = p[kind + "PlaceId"];
        const place = placeId && select(data.places, [placeId])[0].canonicalName;
        if (date || place) person[kind] = { date, place };
      }
    }
    return person;
  });
  const links = select(data.relationships, plan.links).map(r => {
    check(["biological_parent", "partner"].includes(r.kind), "Review this new relationship type separately");
    return { from: ref(r.fromId), to: ref(r.toId), kind: r.kind, evidence: r.epistemic };
  });
  const reached = new Set(["I1"]);
  for (let size = 0; size !== reached.size;) {
    size = reached.size;
    for (const { from, to } of links) {
      if (reached.has(from) || reached.has(to)) reached.add(from).add(to);
    }
  }
  check(people.length === reached.size, "Every person must link to the starting relative");
  function mentions(item) {
    check(item.personIds?.length, "Unattributed material needs separate review");
    return item.personIds.map(ref);
  }
  const stories = select(data.stories, plan.stories).map(s => ({
    people: mentions(s), title: s.title, body: s.body, citations: s.citations
  }));
  const sources = select(data.sources, plan.sources).map(s => ({
    people: mentions(s), title: s.title, citation: s.citation, tier: s.tier
  }));
  return { people, links, stories, sources };
}

// One family per parent edge. Combining two parents in a FAM makes some readers invent a marriage.
function gedcom({ people, links }) {
  const lines = ["0 HEAD", "1 SOUR FamilyArchive", "1 GEDC", "2 VERS 7.0"];
  const families = links.filter(r => r.kind === "biological_parent" &&
    ["verified", "documented", "strongly_supported", "likely"].includes(r.evidence)).map(r => ({
    ...r, sex: people.find(p => p.id === r.from).sex
  })).filter(r => r.sex === "M" || r.sex === "F");
  const field = text => text.replace(/[\u0000-\u001f\u007f]+/g, " ").replaceAll("@", "@@");
  for (const p of people) {
    lines.push("0 @" + p.id + "@ INDI", "1 NAME " + field(p.name));
    if (p.sex === "M" || p.sex === "F") lines.push("1 SEX " + p.sex);
    for (const [key, tag] of [["birth", "BIRT"], ["death", "DEAT"]]) {
      if (!p[key]?.date) continue;
      lines.push("1 " + tag, "2 DATE " + field(p[key].date));
      if (p[key].place) lines.push("2 PLAC " + field(p[key].place));
    }
    lines.push("1 NOTE Evidence grade " + field(p.evidence) + ". Check branch.json before merging.");
    families.forEach((r, i) => {
      if (r.from === p.id) lines.push("1 FAMS @F" + (i + 1) + "@");
      if (r.to === p.id) lines.push("1 FAMC @F" + (i + 1) + "@");
    });
  }
  families.forEach((r, i) => lines.push("0 @F" + (i + 1) + "@ FAM",
    "1 " + (r.sex === "M" ? "HUSB" : "WIFE") + " @" + r.from + "@",
    "1 CHIL @" + r.to + "@", "1 NOTE Parent link evidence grade " + field(r.evidence)));
  return [...lines, "0 TRLR", ""].join("\n");
}

const stringify = value => JSON.stringify(value, null, 2) + "\n";
export function render(copy, date) {
  const label = id => id + " " + copy.people.find(p => p.id === id).name;
  const notes = [
    "Private family copy · " + date, "",
    "Import tree.ged into an empty tree. Keep this folder private and check permission before sharing.",
    "Each parent link has its own family record. Some apps may show only one parent or treat tentative links as proven.",
    "Check the links below before merging. Partners, disputed or candidate links, parents with unspecified roles, place-only details, biographies, stories and citations stay in the companion files.",
    "This selection leaves out private notes, media and unselected records. It does not sync with the shared tree.",
    "", "People", ...copy.people.map(p => [label(p.id) + " (" + p.evidence + ")", p.biography].filter(Boolean).join("\n")),
    "", "Relationships", ...copy.links.map(r => label(r.from) +
      (r.kind === "partner" ? " — partner of " : " — parent of ") + label(r.to) + " (" + r.evidence + ")"),
    "", "Stories", ...copy.stories.map(s => [s.title, s.body, ...(s.citations ?? [])].join("\n")),
    "", "Sources", ...copy.sources.map(s => [s.title, s.citation, s.tier].join("\n"))
  ];
  return { "Read me.txt": notes.join("\n") + "\n", "branch.json": stringify(copy), "tree.ged": gedcom(copy) };
}

export function reviewCode(files) {
  return createHash("sha256").update(stringify(files)).digest("hex");
}

if (import.meta.main) {
  const dir = ".local-data/";
  const load = file => JSON.parse(readFileSync(dir + file, "utf8"));
  const data = load("published-bundle.json");
  validatePublishedBundle(data);
  const copy = prepare(data, load("branch-plan.json"));
  const date = new Date().toISOString().slice(0, 10);
  const files = render(copy, date);
  const code = reviewCode(files);
  if (process.argv.length === 2) {
    for (const [name, text] of Object.entries(files)) console.log(name + "\n" + text);
    console.log("Check every line privately before using --approve=" + code);
  } else {
    check(process.argv.length === 3 && process.argv[2] === "--approve=" + code,
      "Run preview again. Approval must match today's exact contents.");
    const dest = dir + "branch-" + date + "-" + code.slice(0, 12);
    mkdirSync(dest, { mode: 0o700 });
    for (const [name, text] of Object.entries(files)) writeFileSync(dest + "/" + name, text, { mode: 0o600, flag: "wx" });
    console.log("Private copy prepared in " + dest + ". Nothing sent.");
  }
}
