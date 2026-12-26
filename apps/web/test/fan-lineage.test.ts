import { expect, test } from 'bun:test';
import { createDemoBundle, type PublishedBundle } from '@found/core';
import { computeTreeLayout } from '../src/lib/engine/tree-layout';

const demo = createDemoBundle();
function fan(sexes: string, links: number[][], root = 0) {
	const bundle: PublishedBundle = {
		...demo, archiveId: 'fictional', projectionMode: 'family-passcode',
		people: Array.from(sexes, (sex, i) => ({
			...demo.people[6]!, id: 'person' + i, sex: sex === 'M' || sex === 'F' ? sex : 'U',
			isRedactedPlaceholder: sex === 'X'
		})),
		relationships: links.map(([parent, child], i) => ({
			id: 'edge' + i, kind: 'biological_parent', epistemic: 'verified',
			fromId: 'person' + parent, toId: 'person' + child
		}))
	};
	return computeTreeLayout(bundle, { perspective: 'fan', rootPersonId: 'person' + root }).nodes;
}

test('father on left and mother on right, including incomplete branches', () => {
	for (const links of [[[2,0],[1,0]], [[1,0],[2,0]], [[2,0]], [[1,0]]]) {
		const nodes = fan('UMF', links);
		expect(nodes[0]!.fan?.line).toBeUndefined();
		for (const node of nodes.slice(1)) {
			const father = node.personId === 'person1';
			expect(node.x < 0).toBe(father);
			expect(node.fan?.lineLabel).toBe(father ? 'Paternal line' : 'Maternal line');
		}
	}
});

test('four distinct quadrants, including the same ancestor on two paths', () => {
	const links = [[1,0],[2,0],[3,1],[4,1],[5,2],[6,2],[7,3],[7,6]];
	const nodes = fan('UMFMFMFM', links);
	const quarters = nodes.filter(n => n.generation === 2);
	expect(new Set(quarters.map(n => n.fan?.branch)).size).toBe(4);
	const repeats = nodes.filter(n => n.personId === 'person7');
	expect(repeats.map(n => n.fan?.line).sort()).toEqual(['left','right']);
	for (const n of repeats) {
		const child = quarters.find(c => c.occurrenceId === n.childOccurrenceIds[0])!;
		expect(n.fan?.branch).toBe(child.fan?.branch);
		expect(n.fan?.lineLabel).toBe(child.fan?.lineLabel);
	}
	const refocused = fan('UMFMFMFM', links, 2);
	expect(refocused.find(n => n.personId === 'person5')?.fan?.line).toBe('left');
});

test('ambiguous or withheld parents get distinct neutral labels, without inferring sex', () => {
	for (const sexes of ['UUU','UFF','UMM','UXX']) {
		const nodes = fan(sexes, [[2,0],[1,0]]);
		expect(new Set(nodes.slice(1).map(n => n.fan?.lineLabel))).toEqual(new Set(['Left branch','Right branch']));
		if (sexes === 'UUU') expect(nodes[1]!.x).toBeLessThan(0);
	}
	expect(fan('UUF', [[1,0],[2,0]])[1]!.fan?.lineLabel).toBe('Left branch');
	expect(fan('U', []).length).toBe(1);
});
