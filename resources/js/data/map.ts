import type { MapOptions, StyleSpecification } from 'maplibre-gl';

export const initialCamera = {
    center: [104.92, 12.5],
    zoom: 6,
    maxPitch: 60,
} satisfies Pick<MapOptions, 'center' | 'zoom' | 'maxPitch'>;

export const aspectRatios = [
    { label: '16:9', name: 'Landscape', width: 16, height: 9 },
    { label: '9:16', name: 'Vertical', width: 9, height: 16 },
    { label: '4:5', name: 'Portrait', width: 4, height: 5 },
    { label: '1:1', name: 'Square', width: 1, height: 1 },
];

export const mapThemes = {
    Light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    Dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    Satellite: {
        version: 8,
        sources: {
            imagery: {
                type: 'raster',
                tiles: [
                    'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
                ],
                tileSize: 256,
                maxzoom: 8,
                attribution: '<a href="https://earthdata.nasa.gov/data/tools/gibs">NASA EOSDIS GIBS</a> · Blue Marble',
            },
        },
        layers: [{ id: 'imagery', type: 'raster', source: 'imagery' }],
    },
} satisfies Record<string, string | StyleSpecification>;

export type MapTheme = keyof typeof mapThemes;
export const defaultTheme: MapTheme = 'Dark';

export const photonUrl = 'https://photon.komoot.io/api/';
export const placeZoom: Record<string, number> = { country: 5, state: 8, county: 9, city: 11, town: 12, village: 13, district: 12, coordinates: 13, airport: 13 };

export type PlaceResult = {
    geometry: { coordinates: [number, number] };
    properties: { name?: string; city?: string; state?: string; country?: string; type?: string; code?: string; source?: 'local' | 'live' };
};

type NominatimResult = {
    lon: string;
    lat: string;
    name: string;
    display_name: string;
    addresstype: string;
    address?: { city?: string; state?: string; country?: string; road?: string; suburb?: string };
};

const reverseCache = new Map<string, string>();
let lastNominatimRequest = -Infinity;

async function fetchNominatim(params: URLSearchParams, signal: AbortSignal) {
    // Space reverse lookups apart, including clicks made in quick succession.
    for (let delay = lastNominatimRequest + 1000 - performance.now(); delay > 0; delay = lastNominatimRequest + 1000 - performance.now()) {
        signal.throwIfAborted();
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
    }

    signal.throwIfAborted();
    lastNominatimRequest = performance.now();
    return fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    });
}

export function formatCoordinates(lng: number, lat: number) {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export async function findPlaceName(lng: number, lat: number, signal: AbortSignal) {
    const coordinates = { lon: lng.toFixed(6), lat: lat.toFixed(6) };
    const key = `${coordinates.lon},${coordinates.lat}`;
    const cached = reverseCache.get(key);
    if (cached) return cached;

    try {
        const params = new URLSearchParams({ ...coordinates, lang: 'en', limit: '1' });
        const response = await fetch(`${new URL('/reverse', photonUrl)}?${params}`, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
        });
        if (response.ok) {
            const { features } = await response.json() as {
                features: { properties: { name?: string; street?: string; city?: string; state?: string; country?: string } }[];
            };
            const place = features[0]?.properties;
            const name = place?.name || place?.street || place?.city || place?.state || place?.country;
            if (name) return name;
        }
    } catch {
        signal.throwIfAborted();
    }

    const params = new URLSearchParams({ format: 'jsonv2', ...coordinates, zoom: '18', 'accept-language': 'en' });
    const fallback = await fetchNominatim(params, signal);
    if (!fallback.ok) return;

    const result = await fallback.json() as Partial<NominatimResult>;
    const name = result.name || result.address?.road || result.address?.suburb || result.address?.city || result.display_name?.split(',')[0]?.trim();
    if (name) {
        if (reverseCache.size >= 50) reverseCache.clear();
        reverseCache.set(key, name);
    }
    return name;
}

export const selectionModes = ['Pin', 'Country', 'Province', 'District'] as const;
export type SelectionMode = (typeof selectionModes)[number];
