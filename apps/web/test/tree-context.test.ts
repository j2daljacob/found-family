import { expect, test } from 'bun:test';
import { createDemoBundle, type PublishedBundle } from '@found/core';
import { computeTreeLayout } from '../src/lib/engine/tree-layout';
import { branchOptions, connectedBranches, surroundingBranches } from '../src/lib/engine/tree-context';

const demo = createDemoBundle();
const people = demo.people.slice(0, 8);
const bundle: PublishedBundle = {
	...demo, people, probandId: people[0]!.id,
	relationships: [[0,1],[0,2],[1,3],[1,4],[2,5],[3,6],[4,7]].map(([parent, child], i) => ({
		id: 'link_' + i, kind: 'biological_parent', epistemic: 'verified',
		fromId: people[parent!]!.id, toId: people[child!]!.id
	}))
};

for (const orientation of ['vertical', 'horizontal'] as const) {
	test('wider branches preserve each ' + orientation + ' focus and its real links', () => {
		const whole = computeTreeLayout(bundle, { perspective: 'descendant', orientation, rootPersonId: bundle.probandId });
		for (const person of people) {
			for (const perspective of ['pedigree', 'hourglass', 'descendant'] as const) {
				const active = computeTreeLayout(bundle, { orientation, perspective, rootPersonId: person.id });
				const before = structuredClone(active);
				const context = surroundingBranches(active, whole);
				expect(active).toEqual(before);
				const all = [...active.nodes, ...context.nodes];
				const origin = whole.nodes.find(n => n.personId === person.id)!.generation;
				const expected = whole.nodes.filter(n => perspective === 'hourglass' ||
					(perspective === 'pedigree' ? n.generation >= origin : n.generation <= origin));
				expect(all.map(n => n.personId).sort()).toEqual(expected.map(n => n.personId).sort());
				for (const [i, n] of all.entries()) {
					for (const other of all.slice(0, i)) {
						expect(n.x + n.width <= other.x || other.x + other.width <= n.x ||
							n.y + n.height <= other.y || other.y + other.height <= n.y).toBe(true);
					}
				}
				for (const { a, b, edge } of context.edges) {
					expect(a.personId).toBe(edge.fromPersonId);
					expect(b.personId).toBe(edge.toPersonId);
					expect(whole.edges).toContain(edge);
					expect(all).toContain(a);
					expect(all).toContain(b);
				}
			}
		}
	});
}

// Shared child, two parents, a grandparent and an aunt/uncle on each side,
// and a sibling. The last record has no known connection to this family.
const family: PublishedBundle = {
	...demo, people: demo.people.slice(0, 9), probandId: people[0]!.id,
	relationships: [[1,0],[2,0],[1,3],[2,3],[4,1],[5,2],[4,6],[5,7]].map(([parent, child], i) => ({
		id: 'family_' + i, kind: 'biological_parent', epistemic: 'likely',
		fromId: people[parent!]!.id, toId: people[child!]!.id
	}))
};

for (const orientation of ['vertical','horizontal'] as const) {
	test('context on both sides, independent of evidence grade: ' + orientation, () => {
		const focus = computeTreeLayout(family, { rootPersonId: family.probandId, perspective: 'hourglass', orientation });
		const before = structuredClone(focus);
		const { nodes, edges } = connectedBranches(focus, family);
		expect(focus).toEqual(before);
		expect(focus.nodes.map(n => n.personId).sort()).toEqual([0,1,2,4,5].map(i => people[i]!.id).sort());
		expect(nodes.map(n => n.personId).sort()).toEqual([3,6,7].map(i => people[i]!.id).sort());
		expect(edges.filter(e => e.b.personId === people[3]!.id)).toHaveLength(2);
		for (const n of nodes) {
			for (const m of [...focus.nodes, ...nodes]) {
				if (n === m) continue;
				expect(n.x + n.width <= m.x || m.x + m.width <= n.x ||
					n.y + n.height <= m.y || m.y + m.height <= n.y).toBe(true);
			}
		}
	});
	test('context respects generation boundaries when crossing between branches: ' + orientation, () => {
		for (const perspective of ['pedigree', 'descendant'] as const) {
			const focus = computeTreeLayout(family, { rootPersonId: people[1]!.id, orientation, perspective });
			const { nodes, edges } = connectedBranches(focus, family);
			const ids = [...focus.nodes, ...nodes].map(n => n.personId);
			const expected = perspective === 'pedigree' ? [1,2,4,5,6,7] : [0,1,2,3,6,7];
			expect(ids.sort()).toEqual(expected.map(i => people[i]!.id).sort());
			for (const { a, b } of edges) {
				expect(ids).toContain(a.personId);
				expect(ids).toContain(b.personId);
			}
		}
	});
}

test('focused expansion reveals only the requested siblings and deduplicates both parent links', () => {
	const f = computeTreeLayout(family, { rootPersonId: family.probandId, perspective: 'hourglass' });
	const { visible, groups } = branchOptions(f, family, false);
	expect(visible.size).toBe(0);
	expect(groups.size).toBe(3);
	const siblings = groups.get(f.rootPersonId)!;
	expect(siblings.label).toBe('sibling');
	expect([...siblings.ids]).toEqual([people[3]!.id]);
	const context = connectedBranches(f, family, siblings.ids);
	expect(context.nodes.map(n => n.personId)).toEqual([people[3]!.id]);
	expect(context.edges).toHaveLength(2);
	expect(connectedBranches(f, family, visible).nodes).toHaveLength(0);
});

test('nearby includes siblings of either parent but leaves more distant branches closed', () => {
	const f = computeTreeLayout(family, { rootPersonId: family.probandId, perspective: 'hourglass' });
	const { visible, groups } = branchOptions(f, family, true);
	expect([...visible].sort()).toEqual([3,6,7].map(i => people[i]!.id).sort());
	expect(groups.size).toBe(0);
	const deeper = computeTreeLayout(bundle, { rootPersonId: people[6]!.id, perspective: 'hourglass' });
	const close = branchOptions(deeper, bundle, true);
	expect([...close.visible]).toEqual([people[4]!.id]);
	expect([...close.groups.get(people[1]!.id)!.ids]).toEqual([people[2]!.id]);
});

test('siblings remain discoverable when parents are hidden by the direction', () => {
	const f = computeTreeLayout(family, { rootPersonId: family.probandId, perspective: 'descendant' });
	const { visible } = branchOptions(f, family, true);
	expect([...visible]).toEqual([people[3]!.id]);
	expect(connectedBranches(f, family, visible).nodes.map(n => n.personId)).toEqual([...visible]);
});
