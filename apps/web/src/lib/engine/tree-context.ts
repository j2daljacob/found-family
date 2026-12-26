import type { PublishedBundle, Relationship } from '@found/core/schema';
import { defaultLevelGap } from './tree-layout';
import type { TreeDisplayEdge, TreeDisplayNode, TreeLayoutResult } from './tree-layout';

function includesGeneration(focus: TreeLayoutResult, generation: number) {
	if (focus.perspective === 'pedigree') return generation >= 0;
	if (focus.perspective === 'descendant') return generation <= 0;
	return focus.perspective === 'hourglass';
}

/**
 * Project the founder's other branches around a fixed personal tree. Neither
 * the active layout nor its camera bounds should change when context is hidden.
 * Only use a complete, unambiguous descendant tree for this projection.
 */
export function surroundingBranches(focus: TreeLayoutResult, whole: TreeLayoutResult) {
	const vertical = focus.orientation === 'vertical';
	const byPerson = new Map(focus.nodes.map(n => [n.personId, n]));
	const original = new Map(whole.nodes.map(n => [n.personId, n]));
	const anchor = byPerson.get(focus.rootPersonId);
	const origin = original.get(focus.rootPersonId);
	const nodes: TreeDisplayNode[] = [];
	const edges: { a: TreeDisplayNode; b: TreeDisplayNode; edge: TreeDisplayEdge }[] = [];
	if (!anchor || !origin || original.size !== whole.nodes.length ||
		byPerson.size !== focus.nodes.length || focus.orientation !== whole.orientation ||
		focus.perspective === 'path' || focus.perspective === 'fan') return { nodes, edges };

	// Pack smaller cards on either side of each occupied row or column.
	// Preserve relative order from the descendant chart, including partners.
	const breadth = (n: TreeDisplayNode) => vertical ? n.x + n.width / 2 : n.y + n.height / 2;
	const size = vertical ? 158 : 38;
	const gap = vertical ? 22 : 14;
	const scale = vertical ? 0.8 : 0.62;
	const limits = new Map<number, [number, number]>();
	for (const n of focus.nodes) {
		const source = original.get(n.personId);
		if (!source || source.generation - origin.generation !== n.generation) return { nodes, edges };
		const [lo, hi] = limits.get(n.generation) ?? [Infinity, -Infinity];
		const radius = (vertical ? n.width : n.height) / 2;
		limits.set(n.generation, [Math.min(lo, breadth(n) - radius), Math.max(hi, breadth(n) + radius)]);
	}
	const start = breadth(origin);
	const remaining = whole.nodes.filter(n => !byPerson.has(n.personId))
		.sort((a,b) => Math.abs(breadth(a) - start) - Math.abs(breadth(b) - start));
	const positions = new Map(byPerson);
	for (const n of remaining) {
		const gen = n.generation - origin.generation;
		// Peers belong in both directional views. Omit the opposite side
		// before packing so it can neither displace cards nor draw links.
		if (!includesGeneration(focus, gen)) continue;
		const delta = breadth(n) - start;
		const range = limits.get(gen) ?? [breadth(anchor), breadth(anchor)];
		const target = breadth(anchor) + scale * delta;
		const mid = delta < 0 ? Math.min(target, range[0] - gap - size / 2)
			: Math.max(target, range[1] + gap + size / 2);
		if (delta < 0) range[0] = mid - size / 2;
		else range[1] = mid + size / 2;
		limits.set(gen, range);
		const width = vertical ? size : anchor.width;
		const height = vertical ? anchor.height : size;
		const card = {
			...n, generation: gen, width, height,
			x: vertical ? mid - width / 2 : anchor.x + n.x - origin.x,
			y: vertical ? anchor.y + n.y - origin.y : mid - height / 2
		};
		positions.set(n.personId, card);
		nodes.push(card);
	}
	for (const edge of whole.edges) {
		if (byPerson.has(edge.fromPersonId) && byPerson.has(edge.toPersonId)) continue;
		const a = positions.get(edge.fromPersonId);
		const b = positions.get(edge.toPersonId);
		if (a && b) edges.push({ a, b, edge });
	}
	return { nodes, edges };
}

/**
 * A multi-line archive has no single founder. Walk out from every solid card
 * together so the closest real link wins. Keep traversal separate from drawing:
 * siblings remain peers even when their parents are outside the chosen direction.
 */
export function connectedBranches(focus: TreeLayoutResult, bundle: PublishedBundle, only?: ReadonlySet<string>) {
	const nodes: TreeDisplayNode[] = [];
	const edges: { a: TreeDisplayNode; b: TreeDisplayNode; edge: TreeDisplayEdge }[] = [];
	const root = focus.nodes.find(n => n.side === 'root');
	if (!root || !includesGeneration(focus, 0)) return { nodes, edges };
	const vertical = focus.orientation === 'vertical';
	const step = (vertical ? root.height : root.width) + defaultLevelGap(focus.orientation);
	const width = vertical ? 158 : root.width;
	const height = vertical ? root.height : 38;
	const radius = (vertical ? width : height) / 2;
	const gap = vertical ? 22 : 14;
	const centre = (n: TreeDisplayNode) => vertical ? n.x + n.width / 2 : n.y + n.height / 2;
	const people = new Map(bundle.people.map(p => [p.id, p]));
	type Link = { id: string; delta: number; rel: Relationship };
	const links = new Map<string, Link[]>();
	function link(from: string, id: string, delta: number, rel: Relationship) {
		const list = links.get(from) ?? [];
		list.push({ id, delta, rel });
		links.set(from, list);
	}
	for (const rel of bundle.relationships) {
		const step = rel.kind === 'spouse' || rel.kind === 'partner' ? 0 : 1;
		link(rel.fromId, rel.toId, -step, rel);
		link(rel.toId, rel.fromId, step, rel);
	}

	// Reserve the full span of each solid generation, including repeated ancestors.
	const limits = new Map<number, [number, number]>();
	const placed = new Map<string, TreeDisplayNode>();
	const queue: { id: string; gen: number; mid: number }[] = [];
	const seen = new Set<string>();
	for (const n of focus.nodes) {
		const gen = n.generation;
		const [lo, hi] = limits.get(gen) ?? [Infinity, -Infinity];
		const start = vertical ? n.x : n.y;
		limits.set(gen, [Math.min(lo, start), Math.max(hi, start + (vertical ? n.width : n.height))]);
		if (seen.has(n.personId)) continue;
		placed.set(n.personId, n);
		seen.add(n.personId);
		queue.push({ id: n.personId, gen, mid: centre(n) });
	}
	queue.sort((a,b) => Math.abs(a.gen) - Math.abs(b.gen));
	const direct = new Set(seen);
	const used = new Set<string>();
	function join(rel: Relationship) {
		const a = placed.get(rel.fromId);
		const b = placed.get(rel.toId);
		if (!a || !b || used.has(rel.id)) return;
		used.add(rel.id);
		edges.push({ a, b, edge: { id: rel.id, fromPersonId: a.personId, toPersonId: b.personId,
			fromOccurrenceId: a.occurrenceId, toOccurrenceId: b.occurrenceId,
			kind: rel.kind, epistemic: rel.epistemic } });
	}

	for (const current of queue) {
		for (const { id, delta, rel } of links.get(current.id) ?? []) {
			const person = people.get(id);
			if (!person || seen.has(id)) continue;
			seen.add(id);
			const gen = current.gen + delta;
			let mid = current.mid;
			if (includesGeneration(focus, gen) && (!only || only.has(id))) {
				const span = limits.get(gen);
				if (span) {
					const low = span[0] - gap - radius;
					const high = span[1] + gap + radius;
					mid = Math.abs(low - mid) <= Math.abs(high - mid) ? low : high;
				}
				limits.set(gen, [Math.min(span?.[0] ?? Infinity, mid - radius),
					Math.max(span?.[1] ?? -Infinity, mid + radius)]);
				const node: TreeDisplayNode = {
					person, personId: id, occurrenceId: 'context:' + id, generation: gen,
					depth: Math.abs(gen), width, height, isRepeatOccurrence: false,
					x: vertical ? mid - radius : root.x + gen * step,
					y: vertical ? root.y - gen * step : mid - radius,
					side: delta === 0 ? 'spouse' : delta > 0 ? 'ancestor' : 'descendant',
					parentOccurrenceIds: [], childOccurrenceIds: [], spouseOccurrenceIds: []
				};
				nodes.push(node);
				placed.set(id, node);
				join(rel);
			}
			queue.push({ id, gen, mid });
		}
	}
	// Include every link to the foreground, e.g. both parents of a sibling.
	for (const rel of bundle.relationships) {
		if (direct.has(rel.fromId) !== direct.has(rel.toId)) join(rel);
	}
	return { nodes, edges };
}

export interface BranchGroup {
	ids: Set<string>;
	label: string;
}

/**
 * Each hidden relative has a single expansion control. Prefer a sibling's
 * card over either shared parent, including when a parent is off the chart.
 * Work only with recorded links in the current edition.
 */
export function branchOptions(focus: TreeLayoutResult, bundle: PublishedBundle, nearby: boolean) {
	const eligible = new Set(bundle.people.map(p => p.id));
	const foreground = new Map(focus.nodes.map(n => [n.personId, n.generation]));
	for (const id of foreground.keys()) eligible.delete(id);
	const parents = new Map<string, Set<string>>();
	const children = new Map<string, Set<string>>();
	const partners = new Map<string, Set<string>>();
	function link(map: Map<string, Set<string>>, from: string, to: string) {
		if (!map.has(from)) map.set(from, new Set());
		map.get(from)!.add(to);
	}
	for (const r of bundle.relationships) {
		if (r.kind === 'partner' || r.kind === 'spouse') {
			link(partners, r.fromId, r.toId);
			link(partners, r.toId, r.fromId);
		} else {
			link(parents, r.toId, r.fromId);
			link(children, r.fromId, r.toId);
		}
	}
	const root = focus.rootPersonId;
	const visible = new Set<string>();
	const groups = new Map<string, BranchGroup>();
	const anchors = [...foreground.keys()].sort((a, b) =>
		Math.abs(foreground.get(a)!) - Math.abs(foreground.get(b)!));
	function offer(anchor: string, id: string, delta: number, label: string, close: boolean) {
		if (!eligible.has(id) || !includesGeneration(focus, foreground.get(anchor)! + delta)) return;
		eligible.delete(id);
		if (nearby && close) {
			visible.add(id);
			return;
		}
		const group = groups.get(anchor) ?? { ids: new Set<string>(), label };
		if (group.label !== label) group.label = 'relative';
		group.ids.add(id);
		groups.set(anchor, group);
	}
	for (const id of anchors) {
		for (const parent of parents.get(id) ?? []) {
			for (const sibling of children.get(parent) ?? []) {
				offer(id, sibling, 0, 'sibling', id === root || !!parents.get(root)?.has(id));
			}
		}
	}
	for (const id of anchors) {
		for (const partner of partners.get(id) ?? []) offer(id, partner, 0, 'partner', id === root);
		for (const parent of parents.get(id) ?? []) offer(id, parent, 1, 'parent', id === root);
		for (const child of children.get(id) ?? []) offer(id, child, -1, 'child', id === root);
	}
	return { visible, groups };
}
