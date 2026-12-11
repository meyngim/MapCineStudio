import { builtInThemes, defaultThemeSettings } from '@/data/themes';
import type { ThemeSettings } from '@/data/themes';
import { getTripCameraPreset, inferTripCameraPreset } from '@/data/trip-pacing';
import type { TripCameraPresetId } from '@/data/trip-pacing';
import { anchorItems } from '@/data/overlay-anchors';
import { buildTimeline } from '@/data/timeline';
import { captionPresets, defaultCard, defaultStory, entrances, pinTypes, storyFonts, textStyles } from '@/data/story-styles';
import type {
    Callout, CameraEasing, CameraKeyframe, CaptionPreset, CustomPin, Destination, Entrance, FlowArrow, FontId, Highlight, MusicTrackId,
    NarrationMarker, NarrationMetadata, OverlayAnchor, RouteSegment, StoryCard, StorySettings, TextStyleId,
} from '@/types/project';
import { currentProjectVersion, migrateProject } from '@/stores/project-migrations';

// The project format: one JSON object, stored as ONE JSON column in MySQL
// (projects.data) and as one localStorage value for guests. The audio blob
// itself is never in here — only narration metadata and, for signed-in users,
// the URL the audio can be fetched back from. Older saved versions are
// upgraded on load by project-migrations.ts.
export type ProjectData = {
    version: typeof currentProjectVersion;
    title: string;
    destinations: Destination[];
    routes: RouteSegment[];
    keyframes: Record<string, CameraKeyframe>;
    tripCameraPreset?: TripCameraPresetId;
    earthZoomOpening: boolean;
    highlights: Highlight[];
    callouts: Callout[];
    flowArrows: FlowArrow[];
    customPins: CustomPin[];
    themeSettings: ThemeSettings;
    narration?: NarrationMetadata;
    narrationAudioUrl?: string;
    // Version 4. Missing means no cards, logo, music, or transitions.
    story?: StorySettings;
};

export function emptyProjectData(): ProjectData {
    return {
        version: currentProjectVersion,
        title: 'Untitled map',
        destinations: [],
        routes: [],
        keyframes: {},
        earthZoomOpening: false,
        highlights: [],
        callouts: [],
        flowArrows: [],
        customPins: [],
        themeSettings: defaultThemeSettings,
    };
}

// The store fields that make up a saved project. Everything else in the
// store (active tool, selection, save status) is editor state, not project data.
type ProjectFields = Pick<ProjectData, 'title' | 'destinations' | 'routes' | 'keyframes' | 'tripCameraPreset' | 'earthZoomOpening'
    | 'highlights' | 'callouts' | 'flowArrows' | 'customPins' | 'themeSettings' | 'narration' | 'narrationAudioUrl' | 'story'>;

export function collectProjectData(state: ProjectFields): ProjectData {
    return {
        version: currentProjectVersion,
        title: state.title,
        destinations: state.destinations,
        routes: state.routes,
        keyframes: state.keyframes,
        ...(state.tripCameraPreset ? { tripCameraPreset: state.tripCameraPreset } : {}),
        earthZoomOpening: state.earthZoomOpening,
        highlights: state.highlights,
        callouts: state.callouts,
        flowArrows: state.flowArrows,
        customPins: state.customPins,
        themeSettings: state.themeSettings,
        ...(state.narration ? { narration: state.narration } : {}),
        ...(state.narrationAudioUrl ? { narrationAudioUrl: state.narrationAudioUrl } : {}),
        ...(state.story ? { story: state.story } : {}),
    };
}

// Defensive parsing: stored JSON can come from an older version, a template,
// or a hand-edited value. Anything missing or malformed falls back to the
// empty default instead of crashing the studio.
function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

const easings: CameraEasing[] = ['Linear', 'Ease In', 'Ease Out', 'Smooth', 'Slow Push In', 'Fast Dive', 'Glide', 'Atlas'];

function parseDestinations(value: unknown): Destination[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): Destination[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || !Number.isFinite(item.lng) || !Number.isFinite(item.lat)) return [];
        return [{
            id: item.id,
            name: asString(item.name, `${(item.lat as number).toFixed(4)}, ${(item.lng as number).toFixed(4)}`),
            lng: item.lng as number,
            lat: item.lat as number,
            zoom: asNumber(item.zoom, 10),
            boundaryColor: asString(item.boundaryColor, '#14B8A6'),
            icon: 'pin',
        }];
    });
}

function parseRoutes(value: unknown): RouteSegment[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): RouteSegment[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.fromId !== 'string' || typeof item.toId !== 'string') return [];
        return [{
            id: item.id,
            fromId: item.fromId,
            toId: item.toId,
            kind: item.kind === 'Move' ? 'Move' : 'Route',
            travelMode: ['Fly', 'Drive', 'Walk', 'Sail', 'Transit'].includes(asString(item.travelMode)) ? item.travelMode as RouteSegment['travelMode'] : 'Fly',
            duration: asNumber(item.duration, 2.5),
            lineStyle: ['Solid', 'Dashed', 'Dotted'].includes(asString(item.lineStyle)) ? item.lineStyle as RouteSegment['lineStyle'] : 'Solid',
            lineColor: asString(item.lineColor, '#E63946'),
            lineWidth: asNumber(item.lineWidth, 3),
            showLine: asBoolean(item.showLine, true),
            movingIcon: ['plane', 'car', 'footprints', 'ship', 'train', 'none'].includes(asString(item.movingIcon)) ? item.movingIcon as RouteSegment['movingIcon'] : 'plane',
        }];
    });
}

function parseKeyframes(value: unknown): Record<string, CameraKeyframe> {
    if (!isRecord(value)) return {};
    const keyframes: Record<string, CameraKeyframe> = {};
    for (const [id, item] of Object.entries(value)) {
        if (!isRecord(item)) continue;
        keyframes[id] = {
            destinationId: asString(item.destinationId, id),
            zoom: asNumber(item.zoom, 10),
            tilt: asNumber(item.tilt, 0),
            bearing: asNumber(item.bearing, 0),
            holdSeconds: asNumber(item.holdSeconds, 0.8),
            holdMotion: item.holdMotion === 'float' || item.holdMotion === 'push' || item.holdMotion === 'orbit' ? item.holdMotion : 'none',
            flightSpeed: asNumber(item.flightSpeed, 1),
            easing: easings.includes(item.easing as CameraEasing) ? item.easing as CameraEasing : 'Smooth',
            ...(isCoordinate(item.center) ? { center: [item.center[0], item.center[1]] as [number, number] } : {}),
        };
    }
    return keyframes;
}

function isCoordinate(value: unknown): value is [number, number] {
    return Array.isArray(value) && value.length === 2 && value.every((part) => typeof part === 'number' && Number.isFinite(part))
        && Math.abs(value[1]) <= 90;
}

function parseHighlights(value: unknown): Highlight[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): Highlight[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || !isRecord(item.geojson) || item.geojson.type !== 'Feature') return [];
        return [{
            id: item.id,
            name: asString(item.name),
            source: ['country', 'province', 'district', 'circle', 'shape'].includes(asString(item.source)) ? item.source as Highlight['source'] : 'circle',
            geojson: item.geojson as unknown as Highlight['geojson'],
            fillColor: asString(item.fillColor, '#14b8a6'),
            fillOpacity: asNumber(item.fillOpacity, 0.36),
            borderColor: asString(item.borderColor, '#5eead4'),
            borderWidth: asNumber(item.borderWidth, 2),
            startSeconds: asNumber(item.startSeconds, 0),
            endSeconds: asNumber(item.endSeconds, 3),
            ...parseAnchor(item.anchor),
            ...(typeof item.radiusKm === 'number' ? { radiusKm: item.radiusKm } : {}),
            ...(Array.isArray(item.center) ? { center: item.center as [number, number] } : {}),
        }];
    });
}

function parseCallouts(value: unknown): Callout[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): Callout[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.destinationId !== 'string') return [];
        return [{
            id: item.id,
            destinationId: item.destinationId,
            text: asString(item.text),
            kind: ['number', 'date', 'label'].includes(asString(item.kind)) ? item.kind as Callout['kind'] : 'label',
            startSeconds: asNumber(item.startSeconds, 0),
            endSeconds: asNumber(item.endSeconds, 3),
            ...parseAnchor(item.anchor),
            ...(captionPresets.some(({ id }) => id === item.preset) && item.preset !== 'tag' ? { preset: item.preset as CaptionPreset } : {}),
            ...(entrances.some(({ id }) => id === item.entrance) && item.entrance !== 'fade' ? { entrance: item.entrance as Entrance } : {}),
        }];
    });
}

function parseAnchor(value: unknown): { anchor?: OverlayAnchor } {
    if (!isRecord(value) || typeof value.sceneId !== 'string' || !Number.isFinite(value.offset) || !Number.isFinite(value.length)) return {};
    return { anchor: {
        sceneId: value.sceneId, offset: value.offset as number, length: Math.max(0, value.length as number),
        ...(value.fit === 'stay' ? { fit: 'stay' as const } : {}),
    } };
}

function parseFlowArrows(value: unknown): FlowArrow[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): FlowArrow[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.fromId !== 'string' || typeof item.toId !== 'string') return [];
        return [{
            id: item.id,
            fromId: item.fromId,
            toId: item.toId,
            color: asString(item.color, '#22d3ee'),
            speed: asNumber(item.speed, 1),
            count: asNumber(item.count, 3),
            direction: item.direction === 'reverse' ? 'reverse' : 'forward',
            pulse: asBoolean(item.pulse, false),
        }];
    });
}

function parseCustomPins(value: unknown): CustomPin[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): CustomPin[] => {
        if (!isRecord(item) || typeof item.id !== 'string' || !Number.isFinite(item.lng) || !Number.isFinite(item.lat)) return [];
        return [{
            id: item.id,
            lng: item.lng as number,
            lat: item.lat as number,
            type: pinTypes.includes(item.type as CustomPin['type']) ? item.type as CustomPin['type'] : 'place',
            label: asString(item.label),
            color: asString(item.color, '#14b8a6'),
        }];
    });
}

function parseThemeSettings(value: unknown): ThemeSettings {
    const fallback = defaultThemeSettings;
    if (!isRecord(value)) return fallback;
    const customThemes = Array.isArray(value.customThemes) ? value.customThemes.filter((theme): theme is ThemeSettings['customThemes'][number] =>
        isRecord(theme) && typeof theme.id === 'string' && theme.id.startsWith('custom-') && typeof theme.name === 'string'
        && (theme.base === 'light' || theme.base === 'dark') && isRecord(theme.colors)
        && ['land', 'water', 'roads', 'borders', 'labels'].every((key) => typeof (theme.colors as Record<string, unknown>)[key] === 'string')) : [];
    const selectedId = [...builtInThemes, ...customThemes].some(({ id }) => id === value.selectedId)
        ? value.selectedId as string : fallback.selectedId;
    const layers = { ...fallback.layers };
    for (const key of Object.keys(layers) as (keyof typeof layers)[]) {
        if (isRecord(value.layers) && typeof value.layers[key] === 'boolean') layers[key] = value.layers[key];
    }
    const language = value.language === 'km' || value.language === 'both' ? value.language : 'en';
    return { selectedId, customThemes, layers, language };
}

const hexColor = (value: unknown, fallback: string) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const fontIds = storyFonts.map(({ id }) => id);
const clampNumber = (value: unknown, min: number, max: number, fallback: number) => Math.max(min, Math.min(max, asNumber(value, fallback)));

function parseCard(value: unknown): StoryCard | undefined {
    if (!isRecord(value)) return;
    const fallback = defaultCard('title', '');
    return {
        enabled: asBoolean(value.enabled, true),
        title: asString(value.title).slice(0, 120),
        subtitle: asString(value.subtitle).slice(0, 160),
        style: textStyles.some(({ id }) => id === value.style) ? value.style as TextStyleId : fallback.style,
        ...(fontIds.includes(value.font as FontId) ? { font: value.font as FontId } : {}),
        color: hexColor(value.color, fallback.color),
        background: value.background === 'solid' || value.background === 'clear' ? value.background : 'dim',
        backgroundColor: hexColor(value.backgroundColor, fallback.backgroundColor),
        size: value.size === 'small' || value.size === 'large' ? value.size : 'medium',
        seconds: clampNumber(value.seconds, 1, 10, fallback.seconds),
    };
}

function parseStory(value: unknown): StorySettings | undefined {
    if (!isRecord(value)) return;
    const fallback = defaultStory();
    const titleCard = parseCard(value.titleCard);
    const endCard = parseCard(value.endCard);
    const logo = isRecord(value.logo) && typeof value.logo.src === 'string' && value.logo.src.startsWith('data:image/') ? {
        src: value.logo.src,
        x: clampNumber(value.logo.x, 0, 1, 0.9),
        y: clampNumber(value.logo.y, 0, 1, 0.1),
        width: clampNumber(value.logo.width, 0.03, 0.6, 0.14),
        opacity: clampNumber(value.logo.opacity, 0.1, 1, 1),
    } : undefined;
    const music = isRecord(value.music) && musicTrackIds.includes(value.music.track as MusicTrackId) ? {
        track: value.music.track as MusicTrackId,
        ...(typeof value.music.filename === 'string' ? { filename: value.music.filename } : {}),
        volume: clampNumber(value.music.volume, 0, 1, 0.6),
        fadeSeconds: clampNumber(value.music.fadeSeconds, 0, 10, 2),
        duck: asBoolean(value.music.duck, true),
    } : undefined;
    return {
        ...(titleCard ? { titleCard } : {}),
        ...(endCard ? { endCard } : {}),
        ...(logo ? { logo } : {}),
        ...(music ? { music } : {}),
        transition: value.transition === 'fade' || value.transition === 'wipe' ? value.transition : 'none',
        transitionColor: hexColor(value.transitionColor, fallback.transitionColor),
        font: fontIds.includes(value.font as FontId) ? value.font as FontId : fallback.font,
        accent: hexColor(value.accent, fallback.accent),
    };
}

const musicTrackIds: MusicTrackId[] = ['calm', 'journey', 'upbeat', 'news', 'ambient', 'upload'];

function parseNarration(value: unknown): NarrationMetadata | undefined {
    if (!isRecord(value) || typeof value.filename !== 'string' || !Number.isFinite(value.duration)) return;
    const markers: NarrationMarker[] = Array.isArray(value.markers) ? value.markers.flatMap((item): NarrationMarker[] =>
        isRecord(item) && Number.isFinite(item.time) ? [{ time: item.time as number, label: asString(item.label) }] : []) : [];
    return { filename: value.filename, duration: value.duration as number, markers };
}

export function parseProjectData(input: unknown): ProjectData {
    const fallback = emptyProjectData();
    if (!isRecord(input)) return fallback;
    const value = migrateProject(input);
    const narration = parseNarration(value.narration);
    const audioUrl = asString(value.narrationAudioUrl);
    const destinations = parseDestinations(value.destinations);
    const keyframes = parseKeyframes(value.keyframes);
    const tripCameraPreset = 'tripCameraPreset' in value ? getTripCameraPreset(value.tripCameraPreset)?.id : inferTripCameraPreset(destinations, keyframes);
    const routes = parseRoutes(value.routes);
    const earthZoomOpening = asBoolean(value.earthZoomOpening, false);
    // Every overlay gets an anchor that matches its saved times (version 3).
    // The times are kept exactly, so an older project plays the same.
    const scenes = buildTimeline({ destinations, routes, keyframes, earthZoomOpening });
    const story = parseStory(value.story);
    return {
        version: currentProjectVersion,
        title: asString(value.title, fallback.title) || fallback.title,
        destinations,
        routes,
        keyframes,
        ...(tripCameraPreset ? { tripCameraPreset } : {}),
        earthZoomOpening,
        highlights: anchorItems(parseHighlights(value.highlights), scenes),
        callouts: anchorItems(parseCallouts(value.callouts), scenes),
        flowArrows: parseFlowArrows(value.flowArrows),
        customPins: parseCustomPins(value.customPins),
        themeSettings: parseThemeSettings(value.themeSettings),
        ...(narration ? { narration } : {}),
        ...(audioUrl ? { narrationAudioUrl: audioUrl } : {}),
        ...(story ? { story } : {}),
    };
}
