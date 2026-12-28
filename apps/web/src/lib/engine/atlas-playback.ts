import type { RankedCorridor } from './dataset-views';
import { lineMask, lineSlots } from './atlas-lines';
import { fanColours } from './tree-layout';

// --- Great-Circle Corridor Interpolation ---

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function greatCirclePoints(
	fromCoords: [number, number],
	toCoords: [number, number],
	segments = 48
): [number, number][] {
	const [lng1Deg, lat1Deg] = fromCoords;
	const [lng2Deg, lat2Deg] = toCoords;

	const lat1 = lat1Deg * DEG_TO_RAD;
	const lng1 = lng1Deg * DEG_TO_RAD;
	const lat2 = lat2Deg * DEG_TO_RAD;
	const lng2 = lng2Deg * DEG_TO_RAD;

	const v1: [number, number, number] = [
		Math.cos(lat1) * Math.cos(lng1),
		Math.cos(lat1) * Math.sin(lng1),
		Math.sin(lat1)
	];
	const v2: [number, number, number] = [
		Math.cos(lat2) * Math.cos(lng2),
		Math.cos(lat2) * Math.sin(lng2),
		Math.sin(lat2)
	];

	const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
	const omega = Math.acos(dot);

	const rawPoints: [number, number][] = [];
	for (let i = 0; i <= segments; i++) {
		const t = i / segments;
		let x: number;
		let y: number;
		let z: number;

		if (omega < 1e-5) {
			x = v1[0] + (v2[0] - v1[0]) * t;
			y = v1[1] + (v2[1] - v1[1]) * t;
			z = v1[2] + (v2[2] - v1[2]) * t;
		} else {
			const sinOmega = Math.sin(omega);
			const a = Math.sin((1 - t) * omega) / sinOmega;
			const b = Math.sin(t * omega) / sinOmega;
			x = a * v1[0] + b * v2[0];
			y = a * v1[1] + b * v2[1];
			z = a * v1[2] + b * v2[2];
		}

		const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG;
		const lng = Math.atan2(y, x) * RAD_TO_DEG;
		rawPoints.push([Number(lng.toFixed(4)), Number(lat.toFixed(4))]);
	}

	return rawPoints;
}

export function splitAtDateLine(rawPoints: [number, number][]) {
	// Split cleanly across antimeridian jumps to avoid wrapping bands
	const lines: [number, number][][] = [];
	let current: [number, number][] = [];
	for (const pt of rawPoints) {
		const prev = current[current.length - 1];
		if (prev && Math.abs(pt[0] - prev[0]) > 180) {
			if (current.length >= 2) lines.push(current);
			current = [pt];
		} else {
			current.push(pt);
		}
	}
	if (current.length >= 2) lines.push(current);
	return lines;
}

export function journeyTrace(routes: RankedCorridor[], masks?: ReadonlyMap<string, number>, slot?: number | null) {
	// Screen time conveys distance, never a claim about the duration of a voyage.
	const duration = Math.min(1600, 275 + Math.max(...routes.map(r => r.distanceKm)) * 0.24);
	const paths = routes.map(route => {
		const slots = lineSlots(lineMask(route.personIds, masks, slot));
		return {
			points: greatCirclePoints(route.fromCoords, route.toCoords),
			lanes: slots.length ? slots : [fanColours.length]
		};
	});
	return { duration, paths, routes };
}
export type JourneyTrace = ReturnType<typeof journeyTrace>;

// Interpolate the leading edge between samples so even a slow crossing moves smoothly.
export function traceFeatures(trace: JourneyTrace, progress: number): GeoJSON.FeatureCollection {
	const features: GeoJSON.Feature[] = [];
	for (const { points, lanes } of trace.paths) {
		const t = Math.min(1, Math.max(0, progress)) * (points.length - 1);
		const i = Math.min(Math.floor(t), points.length - 2);
		const [x, y] = points[i]!;
		const [u, v] = points[i + 1]!;
		const dx = ((u - x + 540) % 360) - 180;
		const lng = x + dx * (t - i);
		const tip: [number, number] = [lng > 180 ? lng - 360 : lng < -180 ? lng + 360 : lng, y + (v - y) * (t - i)];
		const prefix = points.slice(0, i + 1);
		if (t > i) prefix.push(tip);
		for (const coordinates of splitAtDateLine(prefix)) {
			lanes.forEach((slot, j) => features.push({
				type: 'Feature', properties: { slot, lane: (j - (lanes.length - 1) / 2) * 4.5 },
				geometry: { type: 'LineString', coordinates }
			}));
		}
		features.push({
			type: 'Feature', properties: { colour: fanColours[lanes[0]!] ?? null },
			geometry: { type: 'Point', coordinates: tip }
		});
	}
	return { type: 'FeatureCollection', features };
}
