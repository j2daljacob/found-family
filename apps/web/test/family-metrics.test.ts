import { test, expect } from 'bun:test';
import { createDemoBundle } from '@found/core';
import { profileMetrics, reviewedGrade, parentLink } from '../src/lib/engine/family-metrics';
const demo = createDemoBundle();
const person = { ...demo.people[0]!, isLiving: true, summary: undefined, birth: undefined, birthPlaceId: undefined };
const document = { id: 's', title: 'Record', citation: 'Archive', tier: 'secondary' as const };
test('source category and completeness do not compound repeated mentions', () => {
	const first = profileMetrics(person, demo, [document]);
	const repeated = profileMetrics(person, demo, [document, { ...document, id: 'new', tier: 'inference' }]);
	expect(first).toEqual(repeated);
	expect(first.quality).toBe('Document');
	expect(first.total).toBe(6);
	expect(profileMetrics({ ...person, isLiving: false }, demo, []).total).toBe(8);
	expect(profileMetrics(person, demo, []).quality).toBe('No source');
	expect(profileMetrics({ ...person, summary: 'Recorded' }, demo, [document]).score).toBeGreaterThan(first.score);
});
test('reviews belong only to the specified pair and require citations', () => {
	const link = {id: 'r', kind:'biological_parent' as const, epistemic:'disputed' as const,
		fromId:'a', toId:'b', reviewBasis:'indirect_records' as const, sourceIds:['s']};
	const bundle = { ...demo, relationships: [link] };
	expect(reviewedGrade(parentLink(bundle,'a','b'))).toBe('disputed');
	expect(reviewedGrade(parentLink(bundle,'b','a'))).toBeUndefined();
	expect(reviewedGrade(parentLink(bundle,'a','c'))).toBeUndefined();
	expect(reviewedGrade({...link,sourceIds:[]})).toBeUndefined();
	expect(reviewedGrade({...link,reviewBasis:undefined})).toBeUndefined();
});
