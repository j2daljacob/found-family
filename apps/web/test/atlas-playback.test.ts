import { expect, test } from 'bun:test';
import { createDemoBundle } from '@found/core';
import { journeyTrace, traceFeatures } from '../src/lib/engine/atlas-playback';
import { computeRankedCorridors } from '../src/lib/engine/dataset-views';

const base = computeRankedCorridors(createDemoBundle())[0]!;
const trip = (from: number, to: number, distanceKm = 5000) => ({
	...base, personIds: ['traveller'], fromCoords: [from, 0] as [number, number],
	toCoords: [to, 0] as [number, number], distanceKm
});

test('playback draws from the origin in either direction without exposing the remaining line', () => {
	for (const sign of [-1, 1]) {
		const trace = journeyTrace([trip(0, sign * 60)]);
		for (const progress of [0, 0.01, 0.5, 1]) {
			const { features } = traceFeatures(trace, progress);
			const tip = features.at(-1)!.geometry;
			if (tip.type !== 'Point') throw new Error('Missing tip');
			expect(tip.coordinates[0]).toBeCloseTo(sign * 60 * progress);
			if (!progress) expect(features).toHaveLength(1);
			else {
				const line = features[0]!.geometry;
				if (line.type !== 'LineString') throw new Error('Missing line');
				expect(line.coordinates[0]![0]).toBeCloseTo(0);
				expect(line.coordinates.at(-1)).toEqual(tip.coordinates);
			}
		}
	}
});

test('shared lanes use one tip per route, respect the selected line and pace the longest trip', () => {
	const masks = new Map([['traveller', 9]]);
	const local = trip(1, 2, 110);
	const batch = journeyTrace([local, trip(0, -60)], masks);
	expect(batch.duration).toBeGreaterThan(journeyTrace([local]).duration);
	const { features } = traceFeatures(batch, 0.5);
	expect(features.filter(f => f.geometry.type === 'Point')).toHaveLength(2);
	expect(features.filter(f => f.geometry.type === 'LineString').map(f => f.properties?.slot)).toEqual([3, 0, 3, 0]);
	expect(journeyTrace([local], masks, 0).paths[0]!.lanes).toEqual([0]);
});

test('a growing route crossing the date line never draws a band around the globe', () => {
	for (const sign of [-1, 1]) {
		const trace = journeyTrace([trip(sign * 170, -sign * 170)]);
		for (const t of [0.49, 0.501, 0.51, 0.8, 1]) {
			for (const { geometry } of traceFeatures(trace, t).features) {
				if (geometry.type === 'Point') expect(Math.abs(geometry.coordinates[0]!)).toBeGreaterThanOrEqual(170);
				if (geometry.type !== 'LineString') continue;
				const xs = geometry.coordinates.map(p => p[0]!);
				expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(10);
			}
		}
	}
});
