import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

test('offline coastlines close locally without bands across the date line', () => {
	const file = new URL('../static/maps/world-land.geojson', import.meta.url);
	const land: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon> =
		JSON.parse(readFileSync(file, 'utf8'));
	expect(land.features.length).toBeGreaterThan(0);
	for (const { geometry } of land.features) {
		const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
		for (const polygon of polygons) for (const ring of polygon) {
			expect(ring.length).toBeGreaterThanOrEqual(4);
			expect(ring[0]).toEqual(ring.at(-1));
			expect(ring.every(([lng], i) => !i || Math.abs(lng! - ring[i - 1]![0]!) <= 180)).toBe(true);
		}
	}
});
