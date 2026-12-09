import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import type { Coordinate } from '@/data/routes';
import type { AreaPolygon } from '@/types/project';

const adminLevels = { Country: 'ADM0', Province: 'ADM1', District: 'ADM2' } as const;
const countryIndex = 'https://services1.arcgis.com/7CPYy0u5Z9IAJ2OG/arcgis/rest/services/geoBoundaries_World/FeatureServer/0/query';
export type AdminMode = keyof typeof adminLevels;
type Boundary = Feature<Polygon | MultiPolygon, { shapeName: string }>;
type Boundaries = FeatureCollection<Polygon | MultiPolygon, Boundary['properties']>;

const boundaryCache = new Map<string, Boundaries>();

function ringContains(ring: Position[], lng: number, lat: number) {
    let inside = false;

    for (let current = 0, previous = ring.length - 1; current < ring.length; previous = current++) {
        const [x1, y1] = ring[current];
        const [x2, y2] = ring[previous];

        // Count intersections of an eastward ray with the ring.
        if ((y1 > lat) !== (y2 > lat) && lng < x1 + ((x2 - x1) * (lat - y1)) / (y2 - y1)) {
            inside = !inside;
        }
    }

    return inside;
}

export async function findAdminArea(
    [lng, lat]: [number, number],
    mode: AdminMode,
    signal: AbortSignal,
): Promise<Boundary | undefined> {
    signal = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    const query = new URLSearchParams({
        f: 'json',
        geometry: `${lng},${lat}`,
        geometryType: 'esriGeometryPoint',
        inSR: '4326',
        outFields: 'ISO_CODE',
        returnGeometry: 'false',
    });
    const indexResponse = await fetch(`${countryIndex}?${query}`, { signal });
    if (!indexResponse.ok) throw new Error('Country lookup failed');

    const index = await indexResponse.json() as { features: { attributes: { ISO_CODE: string } }[] };
    const iso = index.features[0]?.attributes.ISO_CODE;
    if (!iso) return;

    const level = adminLevels[mode];
    const key = `${iso}/${level}`;
    let boundaries = boundaryCache.get(key);

    if (!boundaries) {
        const metadataResponse = await fetch(`https://www.geoboundaries.org/api/current/gbOpen/${key}/`, { signal });
        if (metadataResponse.status === 404) return;
        if (!metadataResponse.ok) throw new Error('Boundary lookup failed');

        const { simplifiedGeometryGeoJSON } = await metadataResponse.json() as { simplifiedGeometryGeoJSON: string };
        const boundaryResponse = await fetch(simplifiedGeometryGeoJSON, { signal });
        if (!boundaryResponse.ok) throw new Error('Boundary download failed');

        boundaries = await boundaryResponse.json() as Boundaries;
        boundaryCache.set(key, boundaries);
    }

    // The country index already performed the country polygon intersection.
    if (mode === 'Country') return boundaries.features[0];

    return boundaries.features.find(({ geometry }) => {
        const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;

        return polygons.some(([outline, ...holes]) =>
            ringContains(outline, lng, lat) && !holes.some((hole) => ringContains(hole, lng, lat)),
        );
    });
}

const radians = Math.PI / 180;
const earthRadiusKm = 6371.0088;

function nearbyLongitude(lng: number, reference: number) {
    return lng + 360 * Math.round((reference - lng) / 360);
}

export function shapePolygon(points: Coordinate[]): Feature<Polygon> {
    const ring = points.map(([lng, lat], index): Coordinate => [
        index ? nearbyLongitude(lng, points[0][0]) : lng, lat,
    ]);
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }, properties: {} };
}

export function circlePolygon(center: Coordinate, radiusKm: number) {
    const [lng, lat] = center;
    const latitude = lat * radians;
    const distance = radiusKm / earthRadiusKm;
    const points = Array.from({ length: 64 }, (_, index): Coordinate => {
        const bearing = -index * 2 * Math.PI / 64;
        const nextLat = Math.asin(Math.sin(latitude) * Math.cos(distance) + Math.cos(latitude) * Math.sin(distance) * Math.cos(bearing));
        const deltaLng = Math.atan2(Math.sin(bearing) * Math.sin(distance) * Math.cos(latitude), Math.cos(distance) - Math.sin(latitude) * Math.sin(nextLat));
        return [lng + deltaLng / radians, nextLat / radians];
    });

    return shapePolygon(points);
}

function ringArea(ring: Position[]) {
    // Integrate strips from the south pole, including rings that wind around a pole.
    let sum = 0;
    for (let index = 0; index < ring.length - 1; index++) {
        const [lng, lat] = ring[index];
        const [nextLng, nextLat] = ring[index + 1];
        sum += (nearbyLongitude(nextLng, lng) - lng) * radians * (2 + Math.sin(lat * radians) + Math.sin(nextLat * radians));
    }
    const sphere = 4 * Math.PI * earthRadiusKm ** 2;
    const area = (Math.abs(sum) * earthRadiusKm ** 2 / 2) % sphere;
    return Math.min(area, sphere - area);
}

export function areaKm2({ geometry }: AreaPolygon) {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polygons.reduce((total, [outline, ...holes]) =>
        total + Math.max(0, ringArea(outline) - holes.reduce((sum, hole) => sum + ringArea(hole), 0)), 0);
}
