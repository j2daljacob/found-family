import { orderPlaceRecords } from '@found/core';
import type { PublishedBundle, PublicEvent } from '@found/core/schema';

type Years = [number, number] | null;
type Link = { person: string; year: number; from: PublicEvent; to: PublicEvent };
const key = (a: string, b: string) => JSON.stringify([a, b]);
const inRange = (link: Link, years: Years) => !years || (link.year >= years[0] && link.year <= years[1]);
const tentative = (e: PublicEvent) => e.epistemic === 'candidate' || e.epistemic === 'disputed';

// Some bundles carry a birth or death only on the person. Mirror the core
// corridor order without adding events to the bundle or duplicating citations.
function observations(bundle: PublishedBundle) {
	const births: PublicEvent[] = [];
	const deaths: PublicEvent[] = [];
	const explicit = new Set<string>();
	for (const e of bundle.events) {
		if (e.kind !== 'birth' && e.kind !== 'death') continue;
		for (const id of e.personIds) explicit.add(JSON.stringify([id, e.kind, e.placeId, e.date?.raw]));
	}
	for (const person of bundle.people) {
		if (person.isRedactedPlaceholder) continue;
		for (const kind of ['birth', 'death'] as const) {
			const placeId = kind === 'birth' ? person.birthPlaceId : person.deathPlaceId;
			const date = person[kind];
			if (!date || !placeId || explicit.has(JSON.stringify([person.id, kind, placeId, date.raw]))) continue;
			(kind === 'birth' ? births : deaths).push({
				id: JSON.stringify([kind, person.id]), personIds: [person.id],
				kind, placeId, date, epistemic: person.epistemic
			});
		}
	}
	return orderPlaceRecords([...births, ...bundle.events, ...deaths]);
}

// Index the visible records once per selection. A slider tick or a click
// never sorts events again or creates a route absent from the projection.
export function indexRouteRecords(bundle: PublishedBundle) {
	const sites = new Set(bundle.places.filter(p => p.lat != null && p.lng != null).map(p => p.id));
	const routes = new Map(bundle.corridors.map(c => [key(c.fromPlaceId, c.toPlaceId),
		{ id: c.id, people: new Set(c.personIds) }]));
	const sources = new Map(bundle.sources.map(s => [s.id, s.citation]));
	const links = new Map<string, Link[]>();
	const years = new Set<number>();
	const last = new Map<string, PublicEvent>();
	for (const to of observations(bundle)) {
		const year = to.date?.sortYear ?? to.date?.latestYear ?? to.date?.earliestYear;
		if (!to.placeId || !sites.has(to.placeId) || year == null) continue;
		for (const person of to.personIds) {
			const from = last.get(person);
			last.set(person, to);
			if (!from?.placeId || from.placeId === to.placeId) continue;
			const route = routes.get(key(from.placeId, to.placeId));
			if (!route?.people.has(person)) continue;
			const entries = links.get(route.id) ?? [];
			years.add(year);
			entries.push({ person, year, from, to });
			links.set(route.id, entries);
		}
	}
	return {
		playbackYears: [...years].sort((a, b) => a - b),
		filterYears(years: Years) {
			const corridors = bundle.corridors.flatMap(c => {
				const visible = links.get(c.id)?.filter(l => inRange(l, years));
				if (!visible?.length) return [];
				const personIds = [...new Set(visible.map(l => l.person))];
				return [{ ...c, personIds, count: personIds.length,
					earliestYear: visible[0]!.year, latestYear: visible.at(-1)!.year }];
			});
			return { ...bundle, corridors };
		},
		tentative(id: string, years: Years) {
			return links.get(id)?.some(l => inRange(l, years) && (tentative(l.from) || tentative(l.to))) ?? false;
		},
		details(id: string, years: Years) {
			const pairs = new Map<string, PublicEvent[]>();
			for (const l of links.get(id) ?? []) {
				if (inRange(l, years)) pairs.set(key(l.from.id, l.to.id), [l.from, l.to]);
			}
			return [...pairs.values()].map(pair => pair.map(e => ({
				date: e.date?.raw, title: e.description || e.kind,
				citation: e.sourceIds?.[0] && sources.get(e.sourceIds[0])
			})));
		}
	};
}
