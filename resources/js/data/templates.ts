import { circlePolygon } from '@/data/boundaries';
import { cameraPresets, createKeyframe, presetKeyframes, routeAlignedBearing } from '@/data/camera-presets';
import type { CameraPresetId } from '@/data/camera-presets';
import { distanceKm, recommendedLegSeconds } from '@/data/flight-math';
import { connectDestinations, defaultBoundaryColor } from '@/data/routes';
import type { Coordinate } from '@/data/routes';
import { buildTimeline } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import { defaultThemeSettings } from '@/data/themes';
import type { Callout, CameraKeyframe, Destination, FlowArrow, Highlight, RouteSegment } from '@/types/project';
import { emptyProjectData, parseProjectData } from '@/stores/project-data';
import type { ProjectData } from '@/stores/project-data';
import { buildTemplate, templateSpecs } from '@/data/template-library';
import type { TemplateCategory } from '@/data/template-library';

// Our templates — complete, editable projects, not videos. Pick one and the
// studio loads it as a new project: swap the stops, restyle the routes, and
// make it yours. (Mappi's examples are Around the World, Japan's Golden
// Route, Classic Italy, and Greek Island Hopping; these are ours.)
export type MapTemplate = {
    id: string;
    name: string;
    category: TemplateCategory;
    description: string;
    meta: string;
    project: ProjectData;
};

type TemplateStop = { id: string; name: string; lng: number; lat: number; zoom: number };

function makeDestinations(stops: TemplateStop[]): Destination[] {
    return stops.map(({ id, name, lng, lat, zoom }) => ({
        id, name, lng, lat, zoom, boundaryColor: defaultBoundaryColor, icon: 'pin' as const,
    }));
}

function legDuration(
    destinations: Destination[],
    route: RouteSegment,
    index: number,
    mode: Parameters<typeof recommendedLegSeconds>[1],
): number {
    const from = destinations.find((stop) => stop.id === route.fromId) ?? destinations[index];
    const to = destinations.find((stop) => stop.id === route.toId) ?? destinations[index + 1];
    return from && to
        ? recommendedLegSeconds(distanceKm([from.lng, from.lat], [to.lng, to.lat]), mode)
        : route.duration;
}

function makeRoutes(destinations: Destination[], change?: (route: RouteSegment, index: number) => RouteSegment): RouteSegment[] {
    const routes = connectDestinations(destinations, []);
    return change ? routes.map(change) : routes;
}

function makeKeyframes(
    presetId: CameraPresetId,
    destinations: Destination[],
    customize?: (frame: CameraKeyframe, index: number, destination: Destination) => Partial<CameraKeyframe>,
) {
    const preset = cameraPresets.find((option) => option.id === presetId) ?? cameraPresets[0];
    const base = presetKeyframes(preset, destinations);
    const keyframes = customize
        ? Object.fromEntries(destinations.map((stop, index) => [stop.id, { ...base[stop.id], ...customize(base[stop.id], index, stop) }]))
        : base;
    return { keyframes, earthZoomOpening: preset.earthZoomOpening };
}

function baseProject(title: string, themeId: string): ProjectData {
    return {
        ...emptyProjectData(),
        title,
        themeSettings: { ...defaultThemeSettings, selectedId: themeId },
    };
}

function holdCallout(timeline: Timeline, index: number, id: string, text: string, kind: Callout['kind']): Callout | undefined {
    const hold = timeline.stops[index]?.hold;
    if (!hold) return;
    return { id, destinationId: timeline.stops[index].destination.id, text, kind, startSeconds: hold.start, endSeconds: hold.end };
}

function circleHighlight(
    id: string, name: string, center: Coordinate, radiusKm: number, color: string, startSeconds: number, endSeconds: number,
): Highlight {
    return {
        id, name, source: 'circle', geojson: circlePolygon(center, radiusKm), radiusKm, center,
        fillColor: color, fillOpacity: 0.3, borderColor: color, borderWidth: 2,
        startSeconds, endSeconds,
    };
}

function newsLocator(): ProjectData {
    const destinations = makeDestinations([
        { id: 'phnom-penh', name: 'Phnom Penh', lng: 104.916, lat: 11.544, zoom: 11 },
        { id: 'siem-reap', name: 'Siem Reap', lng: 103.866, lat: 13.363, zoom: 11 },
    ]);
    const project: ProjectData = {
        ...baseProject('News locator — Phnom Penh to Siem Reap', 'light'),
        destinations,
        routes: makeRoutes(destinations, (route, index) => ({
            ...route,
            duration: legDuration(destinations, route, index, 'Fly'),
        })),
        ...makeKeyframes('slow-push-in', destinations, (_frame, index) => ({
            tilt: 24,
            easing: 'Slow Push In',
            holdMotion: 'push',
            holdSeconds: index === 1 ? 2.3 : 1.8,
        })),
        earthZoomOpening: true,
    };
    const timeline = buildTimeline(project);
    const callout = holdCallout(timeline, 0, 'breaking-news', 'Breaking news', 'label');
    return { ...project, callouts: callout ? [callout] : [] };
}

function tradeFlow(): ProjectData {
    const destinations = makeDestinations([
        { id: 'phnom-penh', name: 'Phnom Penh', lng: 104.916, lat: 11.544, zoom: 10 },
        { id: 'beijing', name: 'Beijing', lng: 116.4074, lat: 39.9042, zoom: 10 },
    ]);
    const project: ProjectData = {
        ...baseProject('Trade flow — Phnom Penh to Beijing', 'dark'),
        destinations,
        routes: makeRoutes(destinations, (route, index) => ({
            ...route,
            duration: legDuration(destinations, route, index, 'Fly'),
        })),
        ...makeKeyframes('globe-to-street', destinations, (_frame, index) => ({
            tilt: 30,
            bearing: routeAlignedBearing(destinations, index, 16),
            easing: 'Smooth',
            holdMotion: index === 1 ? 'push' : 'float',
            holdSeconds: index === 1 ? 2.4 : 1.6,
        })),
        earthZoomOpening: true,
    };
    const timeline = buildTimeline(project);
    const callout = holdCallout(timeline, 1, 'trade-value', '$2.4B trade', 'number');
    const arrow: FlowArrow = {
        id: 'phnom-penh-beijing-trade', fromId: 'phnom-penh', toId: 'beijing',
        color: '#22d3ee', speed: 1, count: 3, direction: 'forward', pulse: true,
    };
    const hub = circleHighlight('phnom-penh-hub', 'Phnom Penh trade hub', [104.916, 11.544], 150, '#14b8a6', 0, timeline.total);
    return { ...project, callouts: callout ? [callout] : [], flowArrows: [arrow], highlights: [hub] };
}

function warExplainer(): ProjectData {
    const destinations = makeDestinations([
        { id: 'kyiv', name: 'Kyiv', lng: 30.5234, lat: 50.4501, zoom: 9 },
        { id: 'kharkiv', name: 'Kharkiv', lng: 36.2304, lat: 49.9935, zoom: 10 },
    ]);
    const project: ProjectData = {
        ...baseProject('War explainer — Kyiv to Kharkiv', 'dark'),
        destinations,
        // Camera-only moves: no route line, no vehicle — the story is the move.
        routes: makeRoutes(destinations, (route, index) => ({
            ...route,
            kind: 'Move',
            duration: legDuration(destinations, route, index, 'Move'),
            showLine: false,
            movingIcon: 'none',
        })),
        ...makeKeyframes('pan-across', destinations, (_frame, index) => ({
            easing: 'Atlas',
            tilt: 16,
            holdMotion: 'push',
            holdSeconds: index === 1 ? 2.3 : 1.8,
        })),
    };
    const timeline = buildTimeline(project);
    const callout = holdCallout(timeline, 1, 'frontline', 'Frontline', 'label');
    const highlights = timeline.stops.map((stop) => circleHighlight(
        `${stop.destination.id}-area`, `${stop.destination.name} area`, [stop.destination.lng, stop.destination.lat], 80, '#E63946',
        stop.hold.start, stop.hold.end,
    ));
    return { ...project, callouts: callout ? [callout] : [], highlights };
}

function travelRoute(): ProjectData {
    const destinations = makeDestinations([
        { id: 'siem-reap', name: 'Siem Reap', lng: 103.866, lat: 13.363, zoom: 11 },
        { id: 'phnom-penh', name: 'Phnom Penh', lng: 104.916, lat: 11.544, zoom: 11 },
        { id: 'ho-chi-minh-city', name: 'Ho Chi Minh City', lng: 106.7009, lat: 10.775, zoom: 10 },
        { id: 'singapore', name: 'Singapore', lng: 103.8198, lat: 1.3521, zoom: 10 },
    ]);
    const project: ProjectData = {
        ...baseProject('Travel route — Siem Reap to Singapore', 'minimal'),
        destinations,
        routes: makeRoutes(destinations, (route, index) => ({
            ...route,
            duration: legDuration(destinations, route, index, 'Fly'),
        })),
        ...makeKeyframes('flyover', destinations, (_frame, index) => ({
            tilt: 36,
            bearing: routeAlignedBearing(destinations, index, 16),
            easing: 'Smooth',
            holdMotion: index === destinations.length - 1 ? 'orbit' : 'float',
            holdSeconds: index === destinations.length - 1 ? 2.4 : 1.6,
        })),
        earthZoomOpening: true,
    };
    const timeline = buildTimeline(project);
    const callout = holdCallout(timeline, 3, 'arriving-singapore', 'Singapore', 'label');
    return { ...project, callouts: callout ? [callout] : [] };
}

function cityFlyover(): ProjectData {
    const destinations = makeDestinations([
        { id: 'eiffel-tower', name: 'Eiffel Tower', lng: 2.2945, lat: 48.8584, zoom: 15 },
        { id: 'louvre', name: 'Louvre', lng: 2.3364, lat: 48.8606, zoom: 15 },
        { id: 'notre-dame', name: 'Notre-Dame', lng: 2.3499, lat: 48.8529, zoom: 15 },
        { id: 'arc-de-triomphe', name: 'Arc de Triomphe', lng: 2.295, lat: 48.8738, zoom: 15 },
    ]);
    const droneBearings = [-18, -6, 10, 24];
    const project: ProjectData = {
        ...baseProject('City flyover — Paris landmarks', 'satellite'),
        destinations,
        routes: makeRoutes(destinations, (route) => ({ ...route, duration: 2.8 })),
        ...makeKeyframes('flyover', destinations, (_frame, index, stop) => ({
            zoom: stop.zoom,
            easing: 'Glide',
            tilt: 54,
            bearing: droneBearings[index] ?? 0,
            holdMotion: 'orbit',
            holdSeconds: index === destinations.length - 1 ? 2.4 : 1.9,
        })),
    };
    const timeline = buildTimeline(project);
    const callout = holdCallout(timeline, 0, 'paris', 'Paris', 'label');
    return { ...project, callouts: callout ? [callout] : [] };
}

export const poipetTemplateId = 'poipet-insider';
const poipetNarrationUrl = '/studio-templates/poipet-insider.mp3';
export const poipetTemplatePreview = '/studio?template=' + poipetTemplateId;

export function isBundledNarration(url?: string) {
    return url === poipetNarrationUrl;
}

function poipetInsider(): ProjectData {
    const destinations = makeDestinations([
        { id: 'phnom-penh', name: 'Phnom Penh', lng: 104.916, lat: 11.544, zoom: 11 },
        { id: 'siem-reap', name: 'Siem Reap', lng: 103.866, lat: 13.363, zoom: 11 },
        { id: 'poipet', name: 'Poipet', lng: 102.562, lat: 13.659, zoom: 12 },
        { id: 'aranyaprathet', name: 'Aranyaprathet', lng: 102.505, lat: 13.692, zoom: 12 },
        { id: 'bangkok', name: 'Bangkok', lng: 100.502, lat: 13.755, zoom: 11 },
        { id: 'kuala-lumpur', name: 'Kuala Lumpur', lng: 101.694, lat: 3.139, zoom: 11 },
        { id: 'singapore', name: 'Singapore', lng: 103.8198, lat: 1.3521, zoom: 11 },
    ]);
    const holds = [2.3, 1.8, .8, .8, 2, 2, 3];
    const durations = [3.57, 2.5, 2.5, 3.8467, 3.8467, 3.8466];
    const project: ProjectData = {
        ...baseProject('Poipet Insider · From the Mekong to the Malay Peninsula', poipetTemplateId),
        destinations,
        earthZoomOpening: true,
        keyframes: Object.fromEntries(destinations.map((stop, index) => [
            stop.id, {
                ...createKeyframe(stop),
                holdSeconds: holds[index],
                tilt: index === 2 || index === 3 ? 34 : index === 6 ? 28 : 22,
                bearing: routeAlignedBearing(destinations, index, 14),
                easing: 'Smooth',
                holdMotion: index === 6 ? 'push' : 'float',
            },
        ])),
        routes: makeRoutes(destinations).map((route, index) => ({
            ...route, duration: durations[index],
            ...(route.fromId === 'poipet' ? { travelMode: 'Walk', movingIcon: 'footprints', lineStyle: 'Dotted', lineColor: '#2dd4bf' } : {}),
        })),
        narrationAudioUrl: poipetNarrationUrl,
        narration: {
            filename: 'Poipet Insider – Timed Narration.mp3',
            duration: 35.3,
            markers: [{ time: 12.3, label: 'Border crossing' }, { time: 20.62, label: 'Bangkok' }],
        },
    };

    const timeline = buildTimeline(project);
    const captions = [
        'CAMBODIA · The Mekong', 'SIEM REAP · Gateway to Angkor', 'POIPET · Cambodia–Thailand border',
        'ARANYAPRATHET · Thailand', 'THAILAND · Bangkok', 'MALAYSIA · Kuala Lumpur', 'SINGAPORE · Gateway to the Strait',
    ];
    const callouts = timeline.stops.map((stop, index): Callout => ({
        id: stop.destination.id + '-title', destinationId: stop.destination.id,
        text: captions[index], kind: 'label',
        startSeconds: index === 2 ? 12.3 : index === 3 ? 15.6 : stop.hold.start,
        endSeconds: index === 2 ? 15.5 : index === 3 ? 17.7 : stop.hold.end,
    }));

    return {
        ...project, callouts,
        highlights: [circleHighlight('poipet-border', 'Poipet border crossing', [102.550, 13.663], 5, '#2dd4bf', 11.7, 17.3)],
    };
}

export const templates: MapTemplate[] = [
    {
        id: poipetTemplateId,
        name: 'Poipet Insider',
        category: 'Travel',
        description: 'Travel from Cambodia to Singapore via the Poipet crossing, with camera shots, route clips, a border highlight, titles, and timed narration.',
        meta: '7 stops · 35 sec · All 5 tracks',
        project: parseProjectData(poipetInsider()),
    },
    {
        id: 'news-locator', name: 'News locator', category: 'News',
        description: 'A breaking-news locator that moves between two cities. Swap in your own places and the story follows.',
        meta: '2 stops · Earth zoom · Slow Push In',
        project: parseProjectData(newsLocator()),
    },
    {
        id: 'trade-flow', name: 'Trade flow Phnom Penh → Beijing', category: 'Trade',
        description: 'A trade arc with a flow arrow, a callout, and a highlighted hub. Built for business and economics stories.',
        meta: '2 stops · Globe to Street · Flow arrow',
        project: parseProjectData(tradeFlow()),
    },
    {
        id: 'war-explainer', name: 'War & conflict explainer', category: 'Explainer',
        description: 'Camera-only moves between two places, no route line. Add highlights and callouts as the frontline moves.',
        meta: '2 stops · Atlas pan · Camera-only moves',
        project: parseProjectData(warExplainer()),
    },
    {
        id: 'travel-route', name: 'Travel route', category: 'Travel',
        description: 'A four-stop trip down through Southeast Asia. Replace the stops with your own journey.',
        meta: '4 stops · Earth zoom · Flyover',
        project: parseProjectData(travelRoute()),
    },
    {
        id: 'city-flyover', name: 'City flyover', category: 'Real estate',
        description: 'A close flyover of Paris landmarks on the satellite theme. A preview of the v2 3D city feel — swap in your city.',
        meta: '4 stops · Glide flyover · Satellite',
        project: parseProjectData(cityFlyover()),
    },
    ...templateSpecs.map((spec): MapTemplate => {
        const project = parseProjectData(buildTemplate(spec));
        const seconds = Math.round(buildTimeline(project).total);
        return {
            id: spec.id, name: spec.name, category: spec.category, description: spec.description,
            meta: `${spec.stops.length} ${spec.stops.length === 1 ? 'place' : 'places'} · ${seconds} sec${spec.music ? ' · Music' : ''}`,
            project,
        };
    }),
];
