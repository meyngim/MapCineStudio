import { circlePolygon } from '@/data/boundaries';
import { cameraPresets, presetKeyframes, routeAlignedBearing } from '@/data/camera-presets';
import type { CameraPresetId } from '@/data/camera-presets';
import { distanceKm, recommendedLegSeconds } from '@/data/flight-math';
import { connectDestinations, defaultBoundaryColor, travelDefaults } from '@/data/routes';
import { defaultCard, defaultStory } from '@/data/story-styles';
import { defaultThemeSettings } from '@/data/themes';
import { buildTimeline } from '@/data/timeline';
import type { Callout, CameraEasing, CaptionPreset, CustomPin, Destination, Highlight, HoldMotion, MusicTrackId, SceneTransition, TextStyleId, TravelMode } from '@/types/project';
import { emptyProjectData } from '@/stores/project-data';
import type { ProjectData } from '@/stores/project-data';

// Templates described as data: places, how to travel, a camera style, a map
// theme, and the story look (title card, caption style, music, transition).
// buildTemplate turns a description into a complete project. Every place is a
// placeholder the "Make it yours" step replaces.

export type TemplateCategory = 'Travel' | 'News' | 'Trade' | 'Explainer' | 'Real estate' | 'Education';
export const templateCategories: TemplateCategory[] = ['Travel', 'News', 'Trade', 'Explainer', 'Real estate', 'Education'];

type SpecStop = { name: string; lng: number; lat: number; zoom: number; caption?: string; ring?: { km: number; color: string } };
type SpecPin = { type: CustomPin['type']; label: string; lng: number; lat: number };

export type TemplateSpec = {
    id: string;
    name: string;
    category: TemplateCategory;
    description: string;
    stops: SpecStop[];
    travel: TravelMode | 'Move';
    camera: CameraPresetId;
    theme: string;
    title: string;
    subtitle?: string;
    titleStyle: TextStyleId;
    captionPreset: CaptionPreset;
    music?: Exclude<MusicTrackId, 'upload'>;
    transition?: SceneTransition;
    accent: string;
    pins?: SpecPin[];
    endCard?: string;
    easing?: CameraEasing;
    holdMotion?: HoldMotion;
    finalHoldMotion?: HoldMotion;
    holdSeconds?: number;
    finalHoldSeconds?: number;
    tilt?: number;
    earthZoomOpening?: boolean;
};

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function buildTemplate(spec: TemplateSpec): ProjectData {
    const destinations: Destination[] = spec.stops.map(({ name, lng, lat, zoom }) => ({
        id: slug(name), name, lng, lat, zoom, boundaryColor: defaultBoundaryColor, icon: 'pin',
    }));
    const destinationById = new Map(destinations.map((destination) => [destination.id, destination]));
    const routes = connectDestinations(destinations, []).map((route, index) => {
        const from = destinationById.get(route.fromId) ?? destinations[index];
        const to = destinationById.get(route.toId) ?? destinations[index + 1];
        const duration = from && to
            ? recommendedLegSeconds(distanceKm([from.lng, from.lat], [to.lng, to.lat]), spec.travel)
            : route.duration;
        if (spec.travel === 'Move') {
            return { ...route, kind: 'Move' as const, duration, showLine: false, movingIcon: 'none' as const };
        }
        if (spec.travel === 'Fly') return { ...route, duration };
        return { ...route, travelMode: spec.travel, ...travelDefaults[spec.travel], duration };
    });
    const preset = cameraPresets.find(({ id }) => id === spec.camera) ?? cameraPresets[0];
    const baseKeyframes = presetKeyframes(preset, destinations);
    const singleStop = destinations.length === 1;
    const keyframes = Object.fromEntries(destinations.map((destination, index) => {
        const base = baseKeyframes[destination.id];
        const last = index === destinations.length - 1;
        const tilt = spec.tilt !== undefined
            ? (!singleStop && last ? Math.round(spec.tilt * 0.85) : spec.tilt)
            : base.tilt;
        const bearing = destinations.length > 1 && spec.camera !== 'orbit' && spec.camera !== 'pan-across'
            ? routeAlignedBearing(destinations, index, 14)
            : base.bearing;
        return [destination.id, {
            ...base,
            tilt,
            bearing,
            easing: spec.easing ?? base.easing,
            holdMotion: last
                ? (spec.finalHoldMotion ?? spec.holdMotion ?? base.holdMotion)
                : (spec.holdMotion ?? base.holdMotion),
            holdSeconds: last
                ? (spec.finalHoldSeconds ?? Math.max(spec.endCard ? 2.4 : 2.0, spec.holdSeconds ?? base.holdSeconds))
                : (spec.holdSeconds ?? base.holdSeconds),
        }];
    }));
    const project: ProjectData = {
        ...emptyProjectData(),
        title: spec.title,
        destinations,
        routes,
        keyframes,
        earthZoomOpening: spec.earthZoomOpening ?? preset.earthZoomOpening,
        tripCameraPreset: undefined,
        themeSettings: { ...defaultThemeSettings, selectedId: spec.theme },
    };
    const timeline = buildTimeline(project);
    const callouts: Callout[] = timeline.stops.flatMap(({ destination, hold }, index): Callout[] => {
        const text = spec.stops[index].caption;
        if (!text) return [];
        return [{
            id: `${destination.id}-caption`, destinationId: destination.id, text, kind: /^[$€£¥\d]/.test(text) ? 'number' : 'label',
            startSeconds: hold.start, endSeconds: hold.end,
            ...(spec.captionPreset !== 'tag' ? { preset: spec.captionPreset } : {}),
        }];
    });
    const highlights: Highlight[] = timeline.stops.flatMap(({ destination, hold }, index): Highlight[] => {
        const ring = spec.stops[index].ring;
        if (!ring) return [];
        const center: [number, number] = [destination.lng, destination.lat];
        return [{
            id: `${destination.id}-area`, name: `${destination.name} area`, source: 'circle', geojson: circlePolygon(center, ring.km),
            radiusKm: ring.km, center, fillColor: ring.color, fillOpacity: 0.28, borderColor: ring.color, borderWidth: 2,
            startSeconds: hold.start, endSeconds: hold.end,
        }];
    });
    const customPins: CustomPin[] = (spec.pins ?? []).map((pin, index) => ({ id: `${spec.id}-pin-${index}`, color: spec.accent, ...pin }));
    return {
        ...project,
        callouts,
        highlights,
        customPins,
        story: {
            ...defaultStory(),
            accent: spec.accent,
            transition: spec.transition ?? 'none',
            titleCard: { ...defaultCard('title', spec.title), title: spec.title, subtitle: spec.subtitle ?? '', style: spec.titleStyle },
            ...(spec.endCard ? { endCard: { ...defaultCard('end', spec.title), title: spec.endCard, style: spec.titleStyle } } : {}),
            ...(spec.music ? { music: { track: spec.music, volume: 0.55, fadeSeconds: 2, duck: true } } : {}),
        },
    };
}

export const templateSpecs: TemplateSpec[] = [
    {
        id: 'city-break', name: 'Weekend city break', category: 'Travel',
        description: 'Three stops in one city with lower-third captions, a title card and calm music. Swap in your own city.',
        stops: [
            { name: 'Lisbon', lng: -9.1393, lat: 38.7223, zoom: 12, caption: 'Day 1 · Old town' },
            { name: 'Belém', lng: -9.2156, lat: 38.6970, zoom: 14, caption: 'Day 2 · By the river' },
            { name: 'Sintra', lng: -9.3817, lat: 38.8029, zoom: 13, caption: 'Day 3 · Into the hills' },
        ],
        travel: 'Transit', camera: 'flyover', easing: 'Glide', tilt: 44, holdMotion: 'float', finalHoldMotion: 'orbit', holdSeconds: 1.7, finalHoldSeconds: 2.5,
        theme: 'light', title: 'A weekend in Lisbon', subtitle: 'Three days, three moods',
        titleStyle: 'editorial', captionPreset: 'lower-third', music: 'calm', transition: 'fade', accent: '#e07a5f', endCard: 'See you next time',
    },
    {
        id: 'road-trip', name: 'Coastal road trip', category: 'Travel',
        description: 'A drive along a coast with a car icon, place captions and upbeat music.',
        stops: [
            { name: 'San Francisco', lng: -122.4194, lat: 37.7749, zoom: 11, caption: 'Start' },
            { name: 'Monterey', lng: -121.8947, lat: 36.6002, zoom: 12, caption: 'Coffee stop' },
            { name: 'Big Sur', lng: -121.8081, lat: 36.2704, zoom: 11, caption: 'The views' },
            { name: 'Santa Barbara', lng: -119.6982, lat: 34.4208, zoom: 12, caption: 'Sunset' },
        ],
        travel: 'Drive', camera: 'flyover', easing: 'Glide', tilt: 38, holdMotion: 'float', finalHoldMotion: 'push', holdSeconds: 1.6, finalHoldSeconds: 2.3,
        theme: 'minimal', title: 'Road trip', subtitle: 'Four stops down the coast',
        titleStyle: 'headline', captionPreset: 'tag', music: 'upbeat', accent: '#f4a261',
    },
    {
        id: 'island-hopping', name: 'Island hopping', category: 'Travel',
        description: 'A boat trip between islands on the satellite map, with location tags.',
        stops: [
            { name: 'Bali', lng: 115.1889, lat: -8.4095, zoom: 9, caption: 'Bali' },
            { name: 'Gili Trawangan', lng: 116.0326, lat: -8.3506, zoom: 13, caption: 'Gili T' },
            { name: 'Lombok', lng: 116.3249, lat: -8.6500, zoom: 10, caption: 'Lombok' },
        ],
        travel: 'Sail', camera: 'orbit', easing: 'Glide', tilt: 46, holdMotion: 'orbit', holdSeconds: 1.9, finalHoldSeconds: 2.5,
        theme: 'satellite', title: 'Island hopping', subtitle: 'Seven days at sea',
        titleStyle: 'handwritten', captionPreset: 'tag', music: 'journey', transition: 'fade', accent: '#2a9d8f',
    },
    {
        id: 'river-journey', name: 'River journey', category: 'Travel',
        description: 'Follow a river from town to town with a vintage map and gentle music.',
        stops: [
            { name: 'Luang Prabang', lng: 102.1350, lat: 19.8834, zoom: 12, caption: 'Where it begins' },
            { name: 'Vientiane', lng: 102.6331, lat: 17.9757, zoom: 12, caption: 'The capital' },
            { name: 'Pakse', lng: 105.7833, lat: 15.1202, zoom: 12, caption: 'The south' },
        ],
        travel: 'Sail', camera: 'pan-across', easing: 'Glide', tilt: 28, holdMotion: 'float', holdSeconds: 1.8, finalHoldSeconds: 2.4,
        theme: 'vintage', title: 'Down the Mekong', subtitle: 'A slow river journey',
        titleStyle: 'cinema', captionPreset: 'lower-third', music: 'ambient', accent: '#bc6c25',
    },
    {
        id: 'breaking-news', name: 'Breaking news: one place', category: 'News',
        description: 'Zoom from space to one place, ring it in red, and show a headline. Made for fast news clips.',
        stops: [{ name: 'Manila', lng: 120.9842, lat: 14.5995, zoom: 11, caption: 'Breaking: what we know so far', ring: { km: 15, color: '#e63946' } }],
        travel: 'Move', camera: 'globe-to-street', easing: 'Fast Dive', earthZoomOpening: true, tilt: 34, holdMotion: 'push', holdSeconds: 2.6,
        theme: 'dark', title: 'Breaking news', subtitle: 'Manila, Philippines',
        titleStyle: 'news', captionPreset: 'headline', music: 'news', accent: '#e63946',
    },
    {
        id: 'storm-track', name: 'Storm track', category: 'News',
        description: 'Trace a storm across places with red rings and lower-third updates.',
        stops: [
            { name: 'Guam', lng: 144.7937, lat: 13.4443, zoom: 8, caption: 'Monday · Forms near Guam', ring: { km: 120, color: '#e63946' } },
            { name: 'Luzon', lng: 121.0, lat: 16.5, zoom: 7, caption: 'Wednesday · Makes landfall', ring: { km: 180, color: '#e63946' } },
            { name: 'Hong Kong', lng: 114.1694, lat: 22.3193, zoom: 8, caption: 'Friday · Weakens near the coast', ring: { km: 100, color: '#f4a261' } },
        ],
        travel: 'Move', camera: 'pan-across', easing: 'Atlas', tilt: 18, holdMotion: 'push', holdSeconds: 1.7, finalHoldSeconds: 2.3,
        theme: 'dark', title: 'Tracking the storm', subtitle: 'Its path, day by day',
        titleStyle: 'news', captionPreset: 'lower-third', music: 'news', transition: 'wipe', accent: '#e63946',
    },
    {
        id: 'supply-chain', name: 'Supply chain', category: 'Trade',
        description: 'From factory to port to market, with pins and big numbers for each step.',
        stops: [
            { name: 'Shenzhen', lng: 114.0579, lat: 22.5431, zoom: 10, caption: '1.2M units' },
            { name: 'Singapore', lng: 103.8198, lat: 1.3521, zoom: 10, caption: '14 days' },
            { name: 'Rotterdam', lng: 4.4777, lat: 51.9244, zoom: 10, caption: '€38M' },
        ],
        travel: 'Sail', camera: 'globe-to-street', easing: 'Smooth', earthZoomOpening: true, tilt: 30, holdMotion: 'float', finalHoldMotion: 'push', holdSeconds: 1.8, finalHoldSeconds: 2.4,
        theme: 'dark', title: 'From factory to shelf', subtitle: 'How one product travels',
        titleStyle: 'bold', captionPreset: 'big-number', music: 'news', accent: '#22d3ee',
        pins: [
            { type: 'factory', label: 'Factory', lng: 114.1, lat: 22.6 },
            { type: 'port', label: 'Transit port', lng: 103.75, lat: 1.27 },
            { type: 'shop', label: 'Market', lng: 4.9, lat: 52.37 },
        ],
    },
    {
        id: 'export-markets', name: 'Export markets', category: 'Trade',
        description: 'One origin and its top buyers, each with a value and a highlighted area.',
        stops: [
            { name: 'Phnom Penh', lng: 104.916, lat: 11.544, zoom: 7, caption: 'Origin' },
            { name: 'Tokyo', lng: 139.6917, lat: 35.6895, zoom: 7, caption: '$1.8B', ring: { km: 250, color: '#14b8a6' } },
            { name: 'Los Angeles', lng: -118.2437, lat: 34.0522, zoom: 7, caption: '$3.1B', ring: { km: 250, color: '#14b8a6' } },
        ],
        travel: 'Fly', camera: 'globe-to-street', easing: 'Atlas', earthZoomOpening: true, tilt: 22, holdMotion: 'float', finalHoldMotion: 'push', holdSeconds: 1.8, finalHoldSeconds: 2.4,
        theme: 'dark', title: 'Where our exports go', subtitle: 'Top buyers, last year',
        titleStyle: 'boxed', captionPreset: 'big-number', music: 'news', accent: '#14b8a6',
    },
    {
        id: 'how-far', name: 'How far is it?', category: 'Explainer',
        description: 'Show the distance between two places with a big number and a clean light map.',
        stops: [
            { name: 'London', lng: -0.1276, lat: 51.5072, zoom: 9, caption: 'From London' },
            { name: 'Sydney', lng: 151.2093, lat: -33.8688, zoom: 9, caption: '17,000 km' },
        ],
        travel: 'Fly', camera: 'globe-to-street', easing: 'Smooth', earthZoomOpening: true, tilt: 26, holdMotion: 'push', holdSeconds: 1.8, finalHoldSeconds: 2.5,
        theme: 'light', title: 'How far is it?', subtitle: 'Halfway around the world',
        titleStyle: 'minimal', captionPreset: 'big-number', music: 'ambient', accent: '#3a86ff',
    },
    {
        id: 'where-it-happened', name: 'Where it happened', category: 'Explainer',
        description: 'Three places in a story, each with a quote. Good for documentaries and long reads.',
        stops: [
            { name: 'Berlin', lng: 13.405, lat: 52.52, zoom: 11, caption: 'It started here, in a small office.' },
            { name: 'Vienna', lng: 16.3738, lat: 48.2082, zoom: 11, caption: 'Then the idea moved south.' },
            { name: 'Prague', lng: 14.4378, lat: 50.0755, zoom: 11, caption: 'And this is where it took off.' },
        ],
        travel: 'Move', camera: 'slow-push-in', easing: 'Slow Push In', tilt: 24, holdMotion: 'push', holdSeconds: 2.1, finalHoldSeconds: 2.5,
        theme: 'vintage', title: 'Where it happened', subtitle: 'A story in three places',
        titleStyle: 'cinema', captionPreset: 'quote', music: 'ambient', transition: 'fade', accent: '#bc6c25',
    },
    {
        id: 'property-tour', name: 'Property location tour', category: 'Real estate',
        description: 'Start at a home, then visit the school, hospital and shops nearby, with pins and captions.',
        stops: [
            { name: 'The property', lng: 104.9282, lat: 11.5564, zoom: 15, caption: '3 bed · 2 bath · Garden', ring: { km: 0.25, color: '#2a9d8f' } },
            { name: 'Nearby school', lng: 104.9220, lat: 11.5620, zoom: 15, caption: '5 minutes on foot' },
            { name: 'Riverside', lng: 104.9310, lat: 11.5700, zoom: 15, caption: '10 minutes by car' },
        ],
        travel: 'Drive', camera: 'orbit', easing: 'Glide', tilt: 54, holdMotion: 'orbit', holdSeconds: 2.0, finalHoldSeconds: 2.6,
        theme: 'satellite', title: 'Your new home', subtitle: 'The neighbourhood at a glance',
        titleStyle: 'classic', captionPreset: 'lower-third', music: 'calm', accent: '#2a9d8f', endCard: 'Book a viewing',
        pins: [
            { type: 'home', label: 'Home', lng: 104.9282, lat: 11.5564 },
            { type: 'school', label: 'School', lng: 104.9220, lat: 11.5620 },
            { type: 'shop', label: 'Market', lng: 104.9300, lat: 11.5600 },
        ],
    },
    {
        id: 'neighbourhood', name: 'Neighbourhood highlights', category: 'Real estate',
        description: 'A close flyover of the best spots around a location, with icon pins.',
        stops: [
            { name: 'Bangkok', lng: 100.5018, lat: 13.7563, zoom: 14, caption: 'Central location' },
            { name: 'Lumphini Park', lng: 100.5418, lat: 13.7314, zoom: 15, caption: 'Green space' },
            { name: 'Siam', lng: 100.5340, lat: 13.7457, zoom: 15, caption: 'Shopping' },
        ],
        travel: 'Move', camera: 'flyover', easing: 'Glide', tilt: 50, holdMotion: 'orbit', holdSeconds: 1.8, finalHoldSeconds: 2.4,
        theme: 'light', title: 'Living here', subtitle: 'Everything within reach',
        titleStyle: 'ribbon', captionPreset: 'tag', music: 'calm', accent: '#7b2cbf',
        pins: [
            { type: 'tree', label: 'Park', lng: 100.5418, lat: 13.7314 },
            { type: 'shop', label: 'Malls', lng: 100.5340, lat: 13.7457 },
            { type: 'train', label: 'Skytrain', lng: 100.5290, lat: 13.7460 },
        ],
    },
    {
        id: 'history-route', name: 'History route', category: 'Education',
        description: 'A route through history, like a trade road between ancient cities, on a vintage map.',
        stops: [
            { name: "Xi'an", lng: 108.9398, lat: 34.3416, zoom: 7, caption: "Xi'an · The eastern start" },
            { name: 'Samarkand', lng: 66.9597, lat: 39.6542, zoom: 7, caption: 'Samarkand · A great market' },
            { name: 'Istanbul', lng: 28.9784, lat: 41.0082, zoom: 7, caption: 'Istanbul · Gateway to Europe' },
        ],
        travel: 'Transit', camera: 'pan-across', easing: 'Atlas', tilt: 20, holdMotion: 'float', holdSeconds: 1.9, finalHoldSeconds: 2.5,
        theme: 'vintage', title: 'The Silk Road', subtitle: 'A lesson in three cities',
        titleStyle: 'editorial', captionPreset: 'lower-third', music: 'journey', transition: 'fade', accent: '#bc6c25',
    },
    {
        id: 'geography-lesson', name: 'Geography lesson', category: 'Education',
        description: 'Follow a river or a region place by place, with highlighted areas and simple captions.',
        stops: [
            { name: 'Cairo', lng: 31.2357, lat: 30.0444, zoom: 7, caption: 'The delta', ring: { km: 80, color: '#3a86ff' } },
            { name: 'Luxor', lng: 32.6396, lat: 25.6872, zoom: 7, caption: 'The valley', ring: { km: 60, color: '#3a86ff' } },
            { name: 'Aswan', lng: 32.8998, lat: 24.0889, zoom: 7, caption: 'The dam', ring: { km: 60, color: '#3a86ff' } },
        ],
        travel: 'Move', camera: 'pan-across', easing: 'Atlas', tilt: 18, holdMotion: 'float', holdSeconds: 1.8, finalHoldSeconds: 2.4,
        theme: 'light', title: 'The river Nile', subtitle: 'Geography in three stops',
        titleStyle: 'bold', captionPreset: 'tag', music: 'journey', accent: '#3a86ff',
    },
];
