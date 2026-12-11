import type { PlaceResult } from './map';

type IndexRow = [string, number, number, string, string, 'country' | 'state' | 'city' | 'airport', number, string[]];
type IndexedPlace = { place: PlaceResult; names: string[]; region: string; rank: number };

const defaultPhoton = 'https://photon.komoot.io/api';
const maxResults = 8;
const normalize = (value: string) => value.toLowerCase().normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC').trim().replace(/\s+/g, ' ');
let index: Promise<IndexedPlace[]> | undefined;

function readIndex() {
    index ??= fetch('/place-index/world.json').then(async (response) => {
        if (!response.ok) throw new Error('Local place index unavailable');
        const rows = await response.json() as IndexRow[];
        return rows.map(([name, lng, lat, country, state, type, rank, aliases]): IndexedPlace => ({
            place: { geometry: { coordinates: [lng, lat] }, properties: { name, country, state, type, code: type === 'airport' ? aliases.find((alias) => /^[A-Z]{3}$/.test(alias)) : undefined, source: 'local' } },
            names: [name, ...aliases].map(normalize),
            region: normalize([state, country].filter(Boolean).join(' ')),
            rank,
        }));
    }).catch((error) => {
        index = undefined;
        throw error;
    });

    return index;
}

export function coordinateResult(query: string): PlaceResult | 'invalid' | undefined {
    const token = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
    const pattern = new RegExp(`^(${token})\\s*°?\\s*([NS])?(?:\\s*[,;]\\s*|\\s+)(${token})\\s*°?\\s*([EW])?$`, 'i');
    const match = query.trim().match(pattern);
    if (!match) return;
    const [, rawLat, ns, rawLng, ew] = match;
    const lat = ns ? Math.abs(Number(rawLat)) * (ns.toUpperCase() === 'S' ? -1 : 1) : Number(rawLat);
    const lng = ew ? Math.abs(Number(rawLng)) * (ew.toUpperCase() === 'W' ? -1 : 1) : Number(rawLng);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'invalid';

    return { geometry: { coordinates: [lng, lat] }, properties: { name: `${lat}, ${lng}`, type: 'coordinates' } };
}

export async function searchLocalPlaces(query: string): Promise<PlaceResult[]> {
    const term = normalize(query).replace(/[,]+\s*/g, ' ');
    const words = term.split(' ');
    const rows = await readIndex();

    return rows.flatMap((row) => {
        const score = Math.max(...row.names.map((name) => {
            if (name === term) return 5;
            if (name.startsWith(term)) return 4;
            if (words.length > 1 && words[0].length > 1 && name.startsWith(words[0])
                && words.every((word) => name.includes(word) || row.region.includes(word))) return 3;
            if (name.includes(term)) return 2;
            return 0;
        }));
        return score ? [{ row, score }] : [];
    }).sort((a, b) => b.score - a.score
        || Number(b.row.place.properties.type === 'country') - Number(a.row.place.properties.type === 'country')
        || b.row.rank - a.row.rank
    ).slice(0, maxResults).map(({ row }) => row.place);
}

export async function searchLivePlaces(query: string, center: { lng: number; lat: number } | undefined, signal: AbortSignal): Promise<PlaceResult[]> {
    const params = new URLSearchParams({ q: query, limit: String(maxResults) });
    if (center) {
        params.set('lon', String(center.lng));
        params.set('lat', String(center.lat));
    }

    const api = import.meta.env?.VITE_PHOTON_URL || defaultPhoton;
    const response = await fetch(`${api}?${params}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]) });
    if (!response.ok) throw new Error('Live place search is unavailable');
    const { features } = await response.json() as { features?: (PlaceResult & { geometry: { type?: string } })[] };
    return (features ?? []).filter(({ geometry, properties }) => geometry?.type === 'Point'
        && geometry.coordinates.every(Number.isFinite) && properties?.name)
        .map((feature): PlaceResult => ({
            geometry: feature.geometry,
            properties: { ...feature.properties, source: 'live' },
        }));
}

export function combinePlaces(query: string, local: PlaceResult[], live: PlaceResult[]) {
    const term = normalize(query);
    const exactLocal = local.filter(({ properties }) => normalize(properties.name ?? '') === term);
    return [...exactLocal, ...live, ...local].reduce<PlaceResult[]>((kept, place) => {
        const { name, country, type } = place.properties;
        const [lng, lat] = place.geometry.coordinates;
        const duplicate = kept.some(({ properties: other, geometry }) => {
            const [otherLng, otherLat] = geometry.coordinates;
            return normalize(other.name ?? '') === normalize(name ?? '') && other.type === type
                && (type === 'country' || (Math.abs(lng - otherLng) < .08 && Math.abs(lat - otherLat) < .08)
                    || (type === 'state' && country && other.country && normalize(country) === normalize(other.country)));
        });
        if (!duplicate && kept.length < maxResults) kept.push(place);
        return kept;
    }, []);
}
