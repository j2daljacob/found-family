import type { PublishedBundle, EpistemicGrade } from '@found/core/schema';
import { computeTreeLayout, fanColours } from './tree-layout';

// The fan numbers its four wedges from right to left. A bit per wedge
// preserves a shared ancestor, a shared port and a shared route alike.
export function lineSlots(mask: number) {
	return [3, 2, 1, 0].filter(slot => mask & (1 << slot));
}
export function linePaint(mask: number) {
	const slots = lineSlots(mask);
	if (!slots.length) return 'var(--ink-3)';
	if (slots.length === 1) return fanColours[slots[0]!]!;
	const step = 100 / slots.length;
	return 'conic-gradient(' + slots.map((slot, i) =>
		fanColours[slot] + ' ' + i * step + '% ' + (i + 1) * step + '%').join(',') + ')';
}
export function atlasLines(bundle: PublishedBundle, rootPersonId: string) {
	const { nodes } = computeTreeLayout(bundle, { perspective: 'fan', rootPersonId, maxGenerationsUp: 2 });
	const parents = new Map<string, string[]>();
	for (const rel of bundle.relationships) {
		if (!rel.kind.endsWith('_parent')) continue;
		const ids = parents.get(rel.toId) ?? [];
		ids.push(rel.fromId);
		parents.set(rel.toId, ids);
	}
	const masks = new Map<string, number>();
	// Membership follows parent edges only. The fan assigns colours, but
	// its number of available slots never decides who belongs on the map.
	const ancestors = new Set([rootPersonId]);
	for (const id of ancestors) {
		masks.set(id, 0);
		for (const parent of parents.get(id) ?? []) ancestors.add(parent);
	}
	const roots = new Map<number, string>();
	for (const node of nodes) {
		const slot = node.fan?.branch;
		if (slot === undefined) continue;
		roots.set(slot, node.personId);
		const queue = new Set([node.personId]);
		for (const id of queue) {
			masks.set(id, (masks.get(id) ?? 0) | (1 << slot));
			for (const parent of parents.get(id) ?? []) queue.add(parent);
		}
	}
	return { roots, masks };
}

export function lineMask(ids: Iterable<string>, masks?: ReadonlyMap<string, number>, slot?: number | null) {
	let mask = 0;
	for (const id of ids) mask |= masks?.get(id) ?? 0;
	return slot == null ? mask : mask & (1 << slot);
}

// A temporary view for the Atlas only. Keep published archive data intact.
export function scopeAtlas(bundle: PublishedBundle, masks: ReadonlyMap<string, number> | undefined,
	slot: number | null, grade: EpistemicGrade | null, branch: string | null) {
	const people = bundle.people.filter(p =>
		(!grade || p.epistemic === grade) && (!branch || p.branch === branch) &&
		(!masks || (slot === null ? masks.has(p.id) : lineMask([p.id], masks, slot))));
	const ids = new Set(people.map(p => p.id));
	const sites = new Set(people.flatMap(p => [p.birthPlaceId, p.deathPlaceId, p.burialPlaceId]));
	const events = bundle.events.flatMap(event => {
		const personIds = event.personIds.filter(id => ids.has(id));
		if (!personIds.length) return [];
		sites.add(event.placeId);
		return [{ ...event, personIds }];
	});
	const corridors = bundle.corridors.flatMap(c => {
		const personIds = c.personIds.filter(id => ids.has(id));
		if (!personIds.length) return [];
		sites.add(c.fromPlaceId);
		sites.add(c.toPlaceId);
		return [{ ...c, personIds, count: personIds.length }];
	});
	return { ...bundle, people, events, corridors, places: bundle.places.filter(p => sites.has(p.id)) };
}
