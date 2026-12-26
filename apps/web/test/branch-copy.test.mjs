import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { prepare, render, reviewCode } from "../../../family/branch-copy.mjs";
import { parseGedcomToArchive } from "../../../packages/core/src/gedcom.ts";

const people = ["Child", "Parent A", "Parent B", "Outside"].map((displayName, i) => ({
  id: "p" + i, displayName, sex: ["U", "M", "F", "U"][i], epistemic: "likely",
  isLiving: i === 0, privateNotes: ["NEVER"], summary: i === 2 ? "Approved memory" : "NEVER",
  birth: { raw: "190" + i }, birthPlaceId: "x"
}));
const data = {
  kind: "published-bundle", archiveId: "fictional", projectionMode: "family-passcode",
  people, media: [], places: [{ id: "x", canonicalName: "Example Town" }],
  relationships: [
    { id: "a", kind: "biological_parent", fromId: "p1", toId: "p0", epistemic: "likely" },
    { id: "b", kind: "biological_parent", fromId: "p2", toId: "p0", epistemic: "likely" },
    { id: "c", kind: "partner", fromId: "p1", toId: "p2", epistemic: "likely" }
  ],
  stories: [{ id: "s", personIds: ["p0"], title: "Memory", body: "Example", citations: ["A letter"] }],
  sources: [{ id: "t", personIds: ["p1"], title: "Book", citation: "Page 2", file: "NEVER" }],
  mysteries: [{ prompt: "NEVER" }]
};
const plan = { archiveId: "fictional", people: ["p0", "p1", "p2"], livingApproved: ["p0"], vitals: ["p1"], biographies: ["p2"],
  links: ["a", "b", "c"], stories: ["s"], sources: ["t"] };

test("reviewed companion keeps evidence and selected prose, GEDCOM avoids implied marriage", () => {
  const files = render(prepare(data, plan), "2026-01-01");
  expect(JSON.stringify(files)).not.toMatch(/NEVER|Outside|1900|1902/);
  expect(files["Read me.txt"]).toContain("Approved memory");
  expect(files["Read me.txt"]).toContain("A letter");
  expect(files["Read me.txt"]).toContain("Page 2");
  expect(files["Read me.txt"]).toContain("partner of I3 Parent B (likely)");
  const { archive, warnings } = parseGedcomToArchive(files["tree.ged"]);
  expect(warnings).toEqual([]);
  expect(archive.people).toHaveLength(3);
  expect(archive.relationships.map(r => r.kind)).toEqual(["biological_parent", "biological_parent"]);
  expect(archive.events).toHaveLength(1);
  expect(reviewCode(files)).not.toBe(reviewCode(render(prepare(data, { ...plan, stories: [] }), "2026-01-01")));
});

test("copy refuses other editions, unapproved living people, disconnected and out-of-scope records", () => {
  for (const patch of [{ kind: "private-archive" }, { people: people.map(p => ({ ...p, isRedactedPlaceholder: true })) }, { archiveId: "master" }, { media: [{}] },
    { projectionMode: "public" }, { stories: [{ id: "s", personIds: ["p0", "p3"] }] },
    { sources: [{ id: "t", personIds: ["p3"] }] }]) {
    expect(() => prepare({ ...data, ...patch }, plan)).toThrow();
  }
  for (const patch of [{ livingApproved: [] }, { people: [...plan.people, "p3"] },
    { links: ["a"] }, { links: ["unknown"] }, { biographies: ["p3"] }, { people: [] }]) {
    expect(() => prepare(data, { ...plan, ...patch })).toThrow();
  }
});

test("disputed links stay in the companion and text cannot inject GEDCOM records", () => {
  const altered = structuredClone(data);
  altered.people[0].displayName = "Example\n0 @I9@ INDI";
  altered.relationships[1].epistemic = "disputed";
  const files = render(prepare(altered, plan), "2026-01-01");
  expect(files["branch.json"]).toContain("disputed");
  const { archive } = parseGedcomToArchive(files["tree.ged"]);
  expect(archive.people).toHaveLength(3);
  expect(archive.relationships).toHaveLength(1);
});

test("the fictional practice tree imports independently", () => {
  const { archive, warnings } = parseGedcomToArchive(readFileSync(new URL("../src/lib/starter/example.ged", import.meta.url), "utf8"));
  expect(warnings).toEqual([]);
  expect(archive.people).toHaveLength(2);
  expect(archive.relationships).toHaveLength(1);
});
