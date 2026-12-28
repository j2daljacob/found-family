import { expect, test } from 'bun:test';
import { computeRecordCorridors, createDemoBundle, parseFuzzyDate, type PublishedBundle } from '@found/core';
import { atlasLines, lineMask, linePaint, scopeAtlas } from '../src/lib/engine/atlas-lines';

import { indexRouteRecords } from '../src/lib/engine/atlas-records';

const demo = createDemoBundle();
const bundle: PublishedBundle = {
	...demo, archiveId: 'fictional', projectionMode: 'family-passcode',
	people: Array.from('UMFMFMFMU', (sex, i) => ({
		...demo.people[6]!, id: 'p' + i, sex: sex === 'M' || sex === 'F' ? sex : 'U',
		birthPlaceId: undefined, deathPlaceId: undefined, burialPlaceId: undefined
	})),
	relationships: [[1,0],[2,0],[3,1],[4,1],[5,2],[6,2],[7,3],[7,6]].map(([parent, child], i) => ({
		id: 'r' + i, kind: 'biological_parent', epistemic: 'verified',
		fromId: 'p' + parent, toId: 'p' + child
	})),
	places: ['A', 'B'].map((id, i) => ({ ...demo.places[0]!, id, lat: 5, lng: 10 + i })),
	events: ['p3','p6'].flatMap((id, i) => ['A','B'].map((placeId, j) => ({
		...demo.events[0]!, id: id + placeId, personIds: [id], placeId,
		date: parseFuzzyDate(String(1900 + 10 * i + j))
	}))),
	corridors: []
};
bundle.corridors = computeRecordCorridors(bundle.people, bundle.events, bundle.places);
const records = indexRouteRecords(bundle);
const { roots, masks } = atlasLines(bundle, 'p0');

test('Atlas keeps fan order, shared ancestors and individual branch membership', () => {
	expect([3,2,1,0].map(slot => roots.get(slot))).toEqual(['p3','p4','p5','p6']);
	expect(masks.get('p7')).toBe(9);
	expect(masks.has('p8')).toBe(false);
	expect(linePaint(lineMask(['p7'], masks))).toContain('conic-gradient');
	expect(linePaint(lineMask(['p7'], masks, 3))).toBe('#63b4ac');
	const scoped = scopeAtlas(bundle, masks, 0, null, null);
	expect(scoped.people.map(p => p.id)).toEqual(['p6','p7']);
	expect(scoped.corridors[0]?.personIds).toEqual(['p6']);
	expect(scoped.events.length).toBe(2);
	expect(bundle.corridors[0]?.count).toBe(2);
});

test('shared routes use the later record year for each individual, including gaps', () => {
	expect(records.playbackYears).toEqual([1901, 1911]);
	expect(records.filterYears([1901,1901]).corridors[0]?.personIds).toEqual(['p3']);
	expect(records.filterYears([1902,1910]).corridors).toEqual([]);
	expect(records.filterYears([1911,1911]).corridors[0]?.personIds).toEqual(['p6']);
	expect(indexRouteRecords(scopeAtlas(bundle, masks, 3, null, null)).filterYears(null).corridors[0]?.latestYear).toBe(1901);
});

test('the route inspector pairs records for the same person within the chosen time range', () => {
	const pairs = records.details(bundle.corridors[0]!.id, [1911,1911]);
	expect(pairs.map(pair => pair.map(stop => stop.date))).toEqual([['1910','1911']]);
});

test('record uncertainty stays on the dated link and never changes place names or exposes excluded people', () => {
	const c = bundle.corridors[0]!;
	const scoped = indexRouteRecords({ ...bundle, corridors: [{ ...c, personIds: ['p3'] }],
		events: bundle.events.map(e => e.id === 'p3A' ? { ...e, epistemic: 'candidate' } : e) });
	expect(scoped.tentative(c.id, [1900,1902])).toBe(true);
	expect(scoped.tentative(c.id, [1910,1912])).toBe(false);
	expect(scoped.details(c.id, [1910,1912])).toEqual([]);
	expect(scoped.filterYears(null).corridors[0]?.fromLabel).toBe(c.fromLabel);
	expect(scoped.filterYears(null).corridors[0]?.latestYear).toBe(1901);
});

test('a shallow focus never includes descendants, partners or their connected families', () => {
	const family: PublishedBundle = { ...bundle, relationships: [
		...bundle.relationships,
		{ id: 'marriage', kind: 'spouse', epistemic: 'verified', fromId: 'p3', toId: 'p6' }
	] };
	const { masks, roots } = atlasLines(family, 'p3');
	expect(roots.size).toBe(0);
	const result = scopeAtlas(family, masks, null, null, null);
	expect(result.people.map(p => p.id)).toEqual(['p3','p7']);
	expect(result.corridors[0]?.personIds).toEqual(['p3']);
	expect(result.events.flatMap(e => e.personIds)).toEqual(['p3','p3']);
	const single = scopeAtlas(family, atlasLines(family, 'p7').masks, null, null, null);
	expect(single.people.map(p => p.id)).toEqual(['p7']);
	expect(single.corridors).toEqual([]);
	expect(single.places).toEqual([]);
	expect(scopeAtlas(family, undefined, null, null, null).people).toHaveLength(9);
});

test('published person dates can supply missing endpoints without adding unapproved links', () => {
	const traveller = { ...bundle.people[3]!, isRedactedPlaceholder: false,
		birthPlaceId: 'A', birth: parseFuzzyDate('1840'),
		deathPlaceId: 'B', death: parseFuzzyDate('1900') };
	const vitals = { ...bundle, people: [traveller], events: [] };
	const index = indexRouteRecords(vitals);
	expect(index.details(bundle.corridors[0]!.id, null)[0]?.map(e => e.date)).toEqual(['1840','1900']);
	expect(index.filterYears([1900,1900]).corridors[0]?.personIds).toEqual([traveller.id]);
	expect(indexRouteRecords({ ...vitals, corridors: [] }).filterYears(null).corridors).toEqual([]);
	expect(vitals.events.length).toBe(0);
});
