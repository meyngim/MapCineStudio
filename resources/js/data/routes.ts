import { distanceKm, recommendedFlightSeconds } from '@/data/flight-math';
import type { FeatureCollection, LineString, MultiLineString, Position } from 'geojson';
import type { Destination, LineStyle, MovingIcon, RouteSegment, TravelMode } from '@/types/project';

export const defaultLineColor = '#E63946';
export const defaultBoundaryColor = '#14B8A6';
export const travelModes = ['Fly', 'Drive', 'Walk', 'Sail', 'Transit'] as const;
export const lineStyles = ['Solid', 'Dashed', 'Dotted'] as const;
export const lineDashes: Partial<Record<LineStyle, number[]>> = { Dashed: [3, 2], Dotted: [0, 2] };
export const durationLimits = { min: 0.1, max: 60, step: 0.1 };

export const travelDefaults: Record<TravelMode, { duration: number; movingIcon: MovingIcon }> = {
    Fly: { duration: 2.5, movingIcon: 'plane' },
    Drive: { duration: 4, movingIcon: 'car' },
    Walk: { duration: 5, movingIcon: 'footprints' },
    Sail: { duration: 4, movingIcon: 'ship' },
    Transit: { duration: 4, movingIcon: 'train' },
};

export function connectDestinations(destinations: Destination[], previousRoutes: RouteSegment[]): RouteSegment[] {
    const existing = new Map(previousRoutes.map((route) => [route.id, route]));

    return destinations.slice(1).map((to, index) => {
        const from = destinations[index];
        const id = `${from.id}:${to.id}`;
        const previous = existing.get(id) ?? existing.get(`${to.id}:${from.id}`);
        if (previous) return { ...previous, id, fromId: from.id, toId: to.id };

        return {
            id,
            fromId: from.id,
            toId: to.id,
            kind: 'Route',
            travelMode: 'Fly',
            ...travelDefaults.Fly,
            duration: Math.round(recommendedFlightSeconds(distanceKm([from.lng, from.lat], [to.lng, to.lat])) * 10) / 10,
            lineStyle: 'Solid',
            lineColor: defaultLineColor,
            lineWidth: 3,
            showLine: true,
        };
    });
}

export type Coordinate = [lng: number, lat: number];
export type RouteGeometry = LineString | MultiLineString;
export type RoutedMode = 'Drive' | 'Walk';
export type RoutePreview = FeatureCollection<RouteGeometry, Pick<RouteSegment, 'lineStyle' | 'lineColor' | 'lineWidth'> & { routeId: string }>;

const osrmEndpoints: Record<RoutedMode, string> = {
    Drive: 'https://router.project-osrm.org/route/v1/driving',
    // OSRM profiles are set on the server; the main hostname always routes cars.
    Walk: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
};

// Split at ±180° so the renderer does not draw the long way around the world.
export function routeLine(points: Position[]): RouteGeometry {
    let line = [points[0]];
    const lines = [line];

    for (let index = 1; index < points.length; index++) {
        const point = points[index];
        const [lng, lat] = point;
        const [previousLng, previousLat] = points[index - 1];
        const delta = lng - previousLng;

        if (Math.abs(delta) > 180) {
            const edge = delta < 0 ? 180 : -180;
            const continuousLng = lng + 2 * edge;
            const crossing = continuousLng === previousLng ? 0 : (edge - previousLng) / (continuousLng - previousLng);
            const edgeLat = previousLat + crossing * (lat - previousLat);
            line.push([edge, edgeLat]);
            line = [[-edge, edgeLat]];
            lines.push(line);
        }

        line.push(point);
    }

    return lines.length === 1 ? { type: 'LineString', coordinates: line } : { type: 'MultiLineString', coordinates: lines };
}

function globeVector([lng, lat]: Coordinate): [number, number, number] {
    const radians = Math.PI / 180;
    const latitude = lat * radians;
    const longitude = lng * radians;

    return [Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude)];
}

export function greatCircleArc(from: Coordinate, to: Coordinate): RouteGeometry {
    const start = globeVector(from);
    const end = globeVector(to);
    const dot = Math.max(-1, Math.min(1, start[0] * end[0] + start[1] * end[1] + start[2] * end[2]));
    const tangent = end.map((component, index) => component - dot * start[index]);
    const length = Math.hypot(...tangent);
    const angle = Math.atan2(length, dot);
    if (angle < 1e-9) return routeLine([from, to]);

    // Antipodal points have several equally short paths; choose the eastward tangent.
    const longitude = from[0] * Math.PI / 180;
    const direction = length > 1e-9 ? tangent.map((component) => component / length) : [-Math.sin(longitude), Math.cos(longitude), 0];
    const points: Coordinate[] = [from];

    for (let step = 1; step < 64; step++) {
        const distance = angle * step / 64;
        const [x, y, z] = start.map((component, index) => component * Math.cos(distance) + direction[index] * Math.sin(distance));
        points.push([Math.atan2(y, x) * 180 / Math.PI, Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI]);
    }

    return routeLine([...points, to]);
}

export async function fetchOsrmRoute(mode: RoutedMode, from: Coordinate, to: Coordinate, signal: AbortSignal): Promise<RouteGeometry | undefined> {
    const url = `${osrmEndpoints[mode]}/${from.join(',')};${to.join(',')}?overview=full&geometries=geojson&generate_hints=false`;
    const response = await fetch(url, { signal });
    if (!response.ok) return;

    const { code, routes } = await response.json() as { code: string; routes?: { geometry: LineString }[] };
    const geometry = routes?.[0]?.geometry;

    if (code === 'Ok' && geometry?.type === 'LineString' && geometry.coordinates.length >= 2) {
        return routeLine(geometry.coordinates);
    }
}

export function previewRoutes(
    destinations: Destination[],
    routes: RouteSegment[],
    routedGeometry: (route: RouteSegment) => RouteGeometry | undefined,
): RoutePreview {
    const stops = new Map(destinations.map((stop) => [stop.id, stop]));

    return {
        type: 'FeatureCollection',
        features: routes.flatMap((route) => {
            if (!route.showLine) return [];
            const from = stops.get(route.fromId);
            const to = stops.get(route.toId);
            if (!from || !to) return [];

            const start: Coordinate = [from.lng, from.lat];
            const end: Coordinate = [to.lng, to.lat];
            const geometry = route.travelMode === 'Drive' || route.travelMode === 'Walk'
                ? routedGeometry(route) ?? routeLine([start, end])
                : greatCircleArc(start, end);

            return [{
                type: 'Feature',
                geometry,
                properties: { routeId: route.id, lineStyle: route.lineStyle, lineColor: route.lineColor, lineWidth: route.lineWidth },
            }];
        }),
    };
}
