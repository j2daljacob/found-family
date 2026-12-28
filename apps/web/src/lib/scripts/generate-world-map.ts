import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '../../..');
const outFile = path.join(webRoot, 'static', 'maps', 'world-land.geojson');

function roundCoord(n: number): number {
	return Math.round(n * 1000) / 1000;
}

function roundCoordsDeep(value: unknown): unknown {
	if (Array.isArray(value)) {
		if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
			return [roundCoord(value[0]), roundCoord(value[1])];
		}
		return value.map(roundCoordsDeep);
	}
	return value;
}

// The 110m atlas joins some coastlines across ±180°. GeoJSON renderers
// connect those vertices through longitude zero, drawing global bands.
// The source already has seam vertices. Close each side at its own meridian.
function splitAtDateLine(polygon: GeoJSON.Position[][]): GeoJSON.Position[][][] {
	const ring = polygon[0]!;
	const wraps = ring.some(([lng], i) => i > 0 && Math.abs(lng! - ring[i - 1]![0]!) > 180);
	if (!wraps) return [polygon];
	const onSeam = (p: GeoJSON.Position) => Math.abs(p[0]!) === 180;
	const open = ring.slice(0, -1);
	// Some islands repeat a closing vertex once on each side of the seam.
	if (onSeam(open[0]!) && onSeam(open.at(-1)!) && open[0]![1] === open.at(-1)![1] &&
		open.filter(onSeam).length > 2) open.pop();
	if (polygon.length !== 1 || open.filter(onSeam).length !== 2) {
		throw new Error('Review changed world-atlas date line geometry');
	}
	const start = open.findIndex(onSeam);
	const points = [...open.slice(start), ...open.slice(0, start)];
	const end = points.findIndex((p, i) => i > 0 && onSeam(p));
	const parts = [points.slice(0, end + 1), [...points.slice(end), points[0]!]];
	return parts.filter(part => part.length > 2).map(part => {
		const first = [Math.sign(part[1]![0]!) * 180, part[0]![1]!];
		const last = [Math.sign(part.at(-2)![0]!) * 180, part.at(-1)![1]!];
		// A ring surrounding a pole closes at the edge of the projection.
		const pole = first[1]! < 0 ? -90 : 90;
		const cap = first[0] === last[0] ? [] : [[last[0]!, pole], [0, pole], [first[0]!, pole]];
		return [[first, ...part.slice(1, -1), last, ...cap, first]];
	});
}

function landGeometry(g: GeoJSON.Geometry) {
	if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') throw new Error('Expected country polygons');
	const coords = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
	const polygons = (roundCoordsDeep(coords) as GeoJSON.Position[][][]).flatMap(splitAtDateLine);
	return g.type === 'Polygon' && polygons.length === 1
		? { type: 'Polygon', coordinates: polygons[0] }
		: { type: 'MultiPolygon', coordinates: polygons };
}

async function main() {
	const atlasUrl = import.meta.resolve('world-atlas/countries-110m.json');
	const atlasPath = fileURLToPath(atlasUrl);
	const raw = JSON.parse(fs.readFileSync(atlasPath, 'utf8')) as {
		type: 'Topology';
		objects: { countries?: Parameters<typeof feature>[1] };
	};

	const countriesObj = raw.objects.countries;
	if (!countriesObj) {
		throw new Error('world-atlas/countries-110m.json is missing objects.countries');
	}

	const converted = feature(
		raw as unknown as Parameters<typeof feature>[0],
		countriesObj
	) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name?: string }>;

	const features = converted.features.map((f) => ({
		type: 'Feature' as const,
		id: f.id ?? undefined,
		properties: {
			name: typeof f.properties?.name === 'string' ? f.properties.name : ''
		},
		geometry: landGeometry(f.geometry)
	}));

	const output = {
		type: 'FeatureCollection' as const,
		features
	};

	fs.mkdirSync(path.dirname(outFile), { recursive: true });
	const serialized = JSON.stringify(output);
	fs.writeFileSync(outFile, serialized, 'utf8');

	const kb = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
	console.log(`Generated ${outFile} (${features.length} features, ${kb} KB)`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
