import { create } from 'zustand';
import { cameraPresets, createKeyframe, presetKeyframes } from '@/data/camera-presets';
import type { CameraPresetId } from '@/data/camera-presets';
import { findPlaceName, formatCoordinates } from '@/data/map';
import { connectDestinations, defaultBoundaryColor, travelDefaults } from '@/data/routes';
import { isBundledNarration, templates } from '@/data/templates';
import { defaultThemeSettings, readThemeSettings } from '@/data/themes';
import type { CustomThemeDraft, LabelLanguage, ThemeLayers, ThemeSettings } from '@/data/themes';
import { buildTimeline, cameraAtTime } from '@/data/timeline';
import { getTripCameraPreset, resetSceneKeyframe, retimeCameraTrip } from '@/data/trip-pacing';
import { viewToKeyframe, withoutCenter } from '@/data/scene-view';
import { syncOverlays } from '@/data/overlay-anchors';
import type { CameraView } from '@/data/scene-view';
import type { TripCameraPresetId } from '@/data/trip-pacing';
import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';
import { defaultStory } from '@/data/story-styles';
import { swapStop } from '@/data/template-swap';
import type { SwapPlace } from '@/data/template-swap';
import type { Callout, CameraKeyframe, CustomPin, Destination, DestinationActions, DestinationDraft, FlowArrow, Highlight, KeyframeChanges, NarrationMetadata, RouteChanges, RouteSegment, StorySettings } from '@/types/project';
import { collectProjectData, emptyProjectData, parseProjectData } from './project-data';
import { createProjectHistory, snapshotProject } from './project-history';
import type { ProjectData } from './project-data';
import { createCloudProject, fetchLatestProject, updateCloudProject, uploadCloudNarration } from './project-cloud';
import type { BrowserDraftSlot } from './project-autosave';
import { readGuestDraft, writeGuestDraft } from './project-autosave';

// The single source of truth for the studio. The trip logic moved here from
// hooks/use-studio-trip.ts unchanged in behaviour; the page and panels read
// from this store instead of local React state. Playback state (time,
// playing) stays local to the page — it is not project data.
type Story = { highlights: Highlight[]; callouts: Callout[]; flowArrows: FlowArrow[]; customPins: CustomPin[] };
type TripState = Pick<StudioStore, 'destinations' | 'routes' | 'keyframes' | 'earthZoomOpening' | 'highlights' | 'callouts' | 'flowArrows' | 'customPins' | 'narration'>;

export type StoryActions<Item extends { id: string }> = {
    add: (create: (id: string, current: TripState) => Item | undefined) => string;
    change: (id: string, changes: Partial<Omit<Item, 'id'>>) => void;
    remove: (id: string) => void;
};

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface StudioStore {
    destinations: Destination[];
    routes: RouteSegment[];
    keyframes: Record<string, CameraKeyframe>;
    tripCameraPreset?: TripCameraPresetId;
    earthZoomOpening: boolean;
    highlights: Highlight[];
    callouts: Callout[];
    flowArrows: FlowArrow[];
    customPins: CustomPin[];
    narration?: NarrationMetadata;
    // Title and end cards, logo, music, transitions (V4).
    story?: StorySettings;
    changeStory: (update: (story: StorySettings) => StorySettings, group?: string) => void;
    destinationActions: DestinationActions;
    addDestination: (draft: DestinationDraft) => string;
    reorderStop: (id: string, toIndex: number, markerTime?: number) => void;
    splitBlock: (kind: 'camera' | 'route', id: string, time: number) => string | undefined;
    duplicateScene: (id: string) => string | undefined;
    changeRoute: (id: string, changes: RouteChanges) => void;
    changeKeyframe: (id: string, changes: KeyframeChanges) => void;
    // "Use this view": one scene takes the map's current camera. Nothing else changes.
    setSceneView: (id: string, view: CameraView) => void;
    resetScene: (id: string) => void;
    setFlightEasing: (ids: string[], easing: CameraKeyframe['easing']) => void;
    applyPreset: (id: CameraPresetId) => void;
    applyTripCameraPreset: (id: TripCameraPresetId) => void;
    changeTripDuration: (seconds: number) => void;
    setEarthZoomOpening: (value: boolean) => void;
    setNarration: (update: (current: NarrationMetadata | undefined) => NarrationMetadata | undefined) => void;
    addCallout: (destinationId: string) => string | undefined;
    calloutActions: StoryActions<Callout>;
    highlightActions: StoryActions<Highlight>;
    flowArrowActions: StoryActions<FlowArrow>;
    customPinActions: StoryActions<CustomPin>;
    themeSettings: ThemeSettings;
    selectMapTheme: (id: string) => void;
    saveMapTheme: (draft: CustomThemeDraft, id?: string) => void;
    deleteMapTheme: (id: string) => void;
    changeThemeLayer: (key: keyof ThemeLayers, checked: boolean) => void;
    setLanguage: (language: LabelLanguage) => void;
    activeTool: StudioToolId;
    selectedRouteId?: string;
    selectedStopId?: string;
    setActiveTool: (tool: StudioToolId) => void;
    setSelectedRouteId: (id?: string) => void;
    setSelectedStopId: (id?: string) => void;
    title: string;
    projectId?: number;
    projectKey: number;
    isSignedIn: boolean;
    browserDraftSlot: BrowserDraftSlot;
    hydrated: boolean;
    saveStatus: SaveStatus;
    saveError?: string;
    narrationAudioUrl?: string;
    lastSavedJson: string;
    setTitle: (title: string) => void;
    hydrate: (signedIn: boolean, slot: BrowserDraftSlot) => Promise<void>;
    loadProject: (data: ProjectData, projectId?: number, markSaved?: boolean) => void;
    loadTemplate: (templateId: string) => void;
    // After a template loads, the "Make it yours" list of places to replace
    // (editor state, not saved). swapped lists the scenes already replaced.
    makeItYours?: { templateId: string; swapped: string[] };
    swapStop: (id: string, place: SwapPlace) => void;
    finishMakeItYours: () => void;
    saveProject: () => Promise<boolean>;
    canUndo: boolean;
    canRedo: boolean;
    undo: () => boolean;
    redo: () => boolean;
    endHistoryGroup: () => void;
    uploadNarrationAudio: (file: File) => Promise<boolean>;
}

const nameRequests = new Map<string, AbortController>();
let hydratePromise: Promise<void> | undefined;
let hydratedSignedIn: boolean | undefined;

function clearNameRequests() {
    for (const controller of nameRequests.values()) controller.abort();
    nameRequests.clear();
}

export const useStudioStore = create<StudioStore>()((set, get) => {
    const history = createProjectHistory();

    function editProject(update: Partial<StudioStore> | ((state: StudioStore) => Partial<StudioStore>), group?: string) {
        set((state) => {
            const raw = typeof update === 'function' ? update(state) : update;
            if (raw === state) return state;
            const patch = withSyncedOverlays(state, raw);
            if (!history.record(snapshotProject(state), snapshotProject({ ...state, ...patch }), group)) return state;
            return { ...patch, ...history.status() };
        });
    }

    // Text and highlights follow their scene (V3): after an edit that moves or
    // resizes scenes, their times are re-resolved from their anchors. With
    // narration they keep their times instead, so they stay on the voice cue.
    function withSyncedOverlays(state: StudioStore, patch: Partial<StudioStore>): Partial<StudioStore> {
        const tripChanged = 'destinations' in patch || 'routes' in patch || 'keyframes' in patch || 'earthZoomOpening' in patch;
        if (!tripChanged && !('highlights' in patch) && !('callouts' in patch)) return patch;
        const next = { ...state, ...patch };
        const timeline = buildTimeline(next);
        const mode = next.narration ? 'time' : 'scene';
        const highlights = syncOverlays(next.highlights, state.highlights, timeline, mode);
        const callouts = syncOverlays(next.callouts, state.callouts, timeline, mode);
        return {
            ...patch,
            ...(highlights !== next.highlights ? { highlights } : {}),
            ...(callouts !== next.callouts ? { callouts } : {}),
        };
    }

    function applyHistory(direction: 'undo' | 'redo') {
        const state = get();
        const saved = history[direction](snapshotProject(state));
        if (!saved) return false;
        set({
            ...saved,
            ...history.status(),
            selectedStopId: saved.destinations.some(({ id }) => id === state.selectedStopId) ? state.selectedStopId : undefined,
            selectedRouteId: saved.routes.some(({ id }) => id === state.selectedRouteId) ? state.selectedRouteId : undefined,
        });
        return true;
    }
    function resolveStopName({ id, lng, lat }: Destination) {
        const controller = new AbortController();
        nameRequests.set(id, controller);
        const { signal } = controller;

        void findPlaceName(lng, lat, signal)
            .then((resolvedName) => {
                if (!resolvedName || signal.aborted) return;
                history.resolveName(id, resolvedName);
                set((state) => ({
                    destinations: state.destinations.map((stop) => stop.id === id ? { ...stop, name: resolvedName } : stop),
                }));
            })
            .catch(() => { /* The stop already has its coordinate name. */ })
            .finally(() => nameRequests.delete(id));
    }

    function updateStops(update: (stops: Destination[]) => Destination[]) {
        editProject((state) => {
            const destinations = update(state.destinations);
            const keyframes = Object.fromEntries<CameraKeyframe>(destinations.map((destination) => [
                destination.id,
                state.keyframes[destination.id] ?? createKeyframe(destination),
            ]));
            return {
                destinations, keyframes, routes: connectDestinations(destinations, state.routes),
                tripCameraPreset: destinations.length ? state.tripCameraPreset : undefined,
                callouts: state.callouts.filter(({ destinationId }) => keyframes[destinationId]),
                flowArrows: state.flowArrows.filter(({ fromId, toId }) => keyframes[fromId] && keyframes[toId]),
            };
        });
    }

    function addDestination(draft: DestinationDraft) {
        const { name, lng, lat, zoom } = draft;
        const id = crypto.randomUUID();
        const destination: Destination = {
            id, lng, lat, zoom,
            name: name || formatCoordinates(lng, lat),
            boundaryColor: defaultBoundaryColor,
            icon: 'pin',
        };
        updateStops((stops) => [...stops, destination]);
        if (!name) resolveStopName(destination);
        return id;
    }

    function reorderStop(id: string, toIndex: number, markerTime?: number) {
        editProject((state) => {
            const fromIndex = state.destinations.findIndex((stop) => stop.id === id);
            if (fromIndex < 0 || toIndex < 0 || toIndex >= state.destinations.length) return state;
            if (fromIndex === toIndex && markerTime === undefined) return state;

            const destinations = [...state.destinations];
            const [stop] = destinations.splice(fromIndex, 1);
            destinations.splice(toIndex, 0, stop);
            const routes = connectDestinations(destinations, state.routes);
            const next = { ...state, destinations, routes };
            if (markerTime === undefined || toIndex === 0) return { destinations, routes };

            // The previous hold ends at the start of this stop's incoming flight.
            const previous = buildTimeline(next).stops[toIndex - 1];
            if (markerTime < previous.hold.start) return { destinations, routes };
            return {
                destinations, routes,
                keyframes: {
                    ...state.keyframes,
                    [previous.destination.id]: { ...previous.keyframe, holdSeconds: markerTime - previous.hold.start },
                },
            };
        });
    }

    function splitBlock(kind: 'camera' | 'route', id: string, time: number) {
        const trip = get();
        const timeline = buildTimeline(trip);
        const stop = timeline.stops.find((entry) => (kind === 'camera' ? entry.destination.id : entry.route?.route.id) === id);
        const span = kind === 'camera' ? stop?.hold : stop?.route;
        if (!stop || !span || time <= span.start || time >= span.end) return;
        const frame = cameraAtTime(trip, time, timeline);
        if (!frame) return;

        const newId = crypto.randomUUID();
        const [lng, lat] = frame.center;
        const duplicate = {
            ...stop.destination, id: newId, lng, lat, zoom: frame.zoom,
            name: kind === 'route' ? formatCoordinates(lng, lat) : stop.destination.name,
        };
        editProject((state) => {
            const index = state.destinations.findIndex(({ id: stopId }) => stopId === stop.destination.id);
            if (index < 0 || (kind === 'route' && state.routes[index - 1]?.id !== id)) return state;
            const keyframes = { ...state.keyframes };
            const destinations = [...state.destinations];
            const routes = [...state.routes];
            const source = stop.route?.route;

            if (kind === 'route' && source) {
                const firstDuration = (time - span.start) * stop.keyframe.flightSpeed;
                destinations.splice(index, 0, duplicate);
                keyframes[newId] = {
                    ...withoutCenter(stop.keyframe), destinationId: newId, holdSeconds: 0, zoom: frame.zoom, tilt: frame.pitch, bearing: frame.bearing,
                };
                routes.splice(index - 1, 1,
                    { ...source, id: `${source.fromId}:${newId}`, toId: newId, duration: firstDuration },
                    { ...source, id: `${newId}:${source.toId}`, fromId: newId, duration: source.duration - firstDuration },
                );
            } else {
                const stopId = stop.destination.id;
                destinations.splice(index + 1, 0, duplicate);
                keyframes[stopId] = { ...stop.keyframe, holdSeconds: time - span.start };
                keyframes[newId] = { ...stop.keyframe, destinationId: newId, holdSeconds: span.end - time };
                const bridge = connectDestinations([stop.destination, duplicate], [])[0];
                const outgoing = routes[index];
                if (outgoing) routes[index] = { ...outgoing, id: `${newId}:${outgoing.toId}`, fromId: newId };
                routes.splice(index, 0, { ...bridge, kind: 'Move', duration: 0, showLine: false, movingIcon: 'none' });
            }

            return { destinations, routes, keyframes };
        });
        if (kind === 'route') resolveStopName(duplicate);
        return newId;
    }

    // A copy of a scene right after it: same place and camera, joined by a
    // short camera move, so the place can be shown twice (wide, then close).
    // The original's outgoing route moves to the copy, keeping its settings.
    function duplicateScene(id: string) {
        const newId = crypto.randomUUID();
        let added = false;
        editProject((state) => {
            const index = state.destinations.findIndex((stop) => stop.id === id);
            const keyframe = state.keyframes[id];
            if (index < 0 || !keyframe) return state;
            const source = state.destinations[index];
            const copy = { ...source, id: newId };
            const destinations = [...state.destinations];
            destinations.splice(index + 1, 0, copy);
            const routes = state.routes.map((route) => route.fromId === id ? { ...route, id: `${newId}:${route.toId}`, fromId: newId } : route);
            const bridge = connectDestinations([source, copy], [])[0];
            routes.push({ ...bridge, kind: 'Move', duration: 1.2, showLine: false, movingIcon: 'none' });
            added = true;
            return {
                destinations,
                keyframes: { ...state.keyframes, [newId]: { ...keyframe, destinationId: newId } },
                routes: connectDestinations(destinations, routes),
            };
        });
        return added ? newId : undefined;
    }

    function storyActions<Key extends keyof Story>(key: Key) {
        type Item = Story[Key][number];
        function update(edit: (items: Item[], current: TripState) => Item[], group?: string) {
            editProject((state) => ({ [key]: edit(state[key], state) }) as Partial<StudioStore>, group);
        }
        return {
            add(create: (id: string, current: TripState) => Item | undefined) {
                const id = crypto.randomUUID();
                update((items, current) => {
                    const item = create(id, current);
                    return item ? [...items, item] : items;
                });
                return id;
            },
            change(id: string, changes: Partial<Omit<Item, 'id'>>) {
                const fields = Object.keys(changes).sort();
                const continuous = !fields.some((field) => ['kind', 'direction', 'pulse'].includes(field));
                const group = continuous ? [key, id, ...fields].join(':') : undefined;
                update((items) => items.map((item) => item.id === id ? { ...item, ...changes } : item), group);
            },
            remove(id: string) {
                update((items) => items.filter((item) => item.id !== id));
            },
        };
    }

    const calloutActions = storyActions('callouts');

    function addCallout(destinationId: string) {
        return calloutActions.add((id, current) => {
            const hold = buildTimeline(current).stops.find(({ destination }) => destination.id === destinationId)?.hold;
            if (!hold) return;
            return { id, destinationId, text: '', kind: 'label', startSeconds: hold.start, endSeconds: hold.end };
        });
    }

    const destinationActions: DestinationActions = {
        add: addDestination,
        remove(id) {
            nameRequests.get(id)?.abort();
            nameRequests.delete(id);
            updateStops((stops) => stops.filter((stop) => stop.id !== id));
        },
        reorder: reorderStop,
        clear() {
            clearNameRequests();
            // Keeps the title, theme, narration, highlights, and custom pins;
            // drops the destinations, routes, keyframes, callouts, and arrows.
            editProject({
                destinations: [], routes: [], keyframes: {}, tripCameraPreset: undefined, earthZoomOpening: false,
                callouts: [], flowArrows: [],
            });
        },
    };

    function loadProject(data: ProjectData, projectId?: number, markSaved = true) {
        clearNameRequests();
        history.reset();
        const json = JSON.stringify(data);
        set((state) => ({
            title: data.title,
            destinations: data.destinations,
            routes: data.routes,
            keyframes: data.keyframes,
            tripCameraPreset: data.tripCameraPreset,
            earthZoomOpening: data.earthZoomOpening,
            highlights: data.highlights,
            callouts: data.callouts,
            flowArrows: data.flowArrows,
            customPins: data.customPins,
            narration: data.narration,
            narrationAudioUrl: data.narrationAudioUrl,
            themeSettings: data.themeSettings,
            story: data.story,
            makeItYours: undefined,
            projectId,
            projectKey: state.projectKey + 1,
            ...history.status(),
            hydrated: true,
            lastSavedJson: markSaved ? json : '',
            saveStatus: markSaved ? 'saved' : 'idle',
            saveError: undefined,
            selectedRouteId: undefined,
            selectedStopId: undefined,
        }));
    }

    let pendingSave: Promise<boolean> | undefined;

    function saveProject(): Promise<boolean> {
        // A slow cloud save must finish before a newer undo or redo saves;
        // otherwise the older write can arrive at the server after the newer one.
        if (pendingSave) return pendingSave.then(saveProject);
        const state = get();
        const data = collectProjectData(state);
        const json = JSON.stringify(data);
        if (json === state.lastSavedJson) return Promise.resolve(true);
        const isCurrent = () => {
            const now = get();
            return now.projectKey === state.projectKey && now.isSignedIn === state.isSignedIn
                && now.browserDraftSlot === state.browserDraftSlot;
        };
        set({ saveStatus: 'saving', saveError: undefined });

        async function persist() {
            try {
                if (state.isSignedIn) {
                    const project = state.projectId
                        ? await updateCloudProject(state.projectId, data)
                        : await createCloudProject(data);
                    if (isCurrent()) set({ projectId: project.id, lastSavedJson: json, saveStatus: 'saved' });
                } else {
                    writeGuestDraft(state.browserDraftSlot, json);
                    if (isCurrent()) set({ lastSavedJson: json, saveStatus: 'saved' });
                }
                return true;
            } catch (error) {
                if (isCurrent()) set({ saveStatus: 'error', saveError: error instanceof Error ? error.message : 'The project could not be saved.' });
                return false;
            }
        }

        pendingSave = persist().finally(() => { pendingSave = undefined; });
        return pendingSave;
    }

    return {
        ...emptyProjectData(),
        themeSettings: readThemeSettings(),
        destinationActions,
        addDestination,
        reorderStop,
        splitBlock,
        duplicateScene,
        changeRoute(id, changes) {
            const fields = Object.keys(changes).sort();
            const group = fields.length === 1 && ['duration', 'lineWidth', 'lineColor'].includes(fields[0])
                ? ['routes', id, ...fields].join(':') : undefined;
            editProject((state) => ({
                routes: state.routes.map((route) => {
                    if (route.id !== id) return route;
                    const next = { ...route, ...changes };
                    if (next.kind === 'Move') next.movingIcon = 'none';
                    else if (route.kind === 'Move') next.movingIcon = travelDefaults[next.travelMode].movingIcon;
                    return next;
                }),
            }), group);
        },
        setSceneView(id, view) {
            editProject((state) => {
                const stop = state.destinations.find((destination) => destination.id === id);
                const keyframe = state.keyframes[id];
                if (!stop || !keyframe) return state;
                const { center, ...framing } = viewToKeyframe(stop, view);
                const next = { ...withoutCenter(keyframe), ...framing, ...(center ? { center } : {}) };
                return { keyframes: { ...state.keyframes, [id]: next } };
            });
        },
        resetScene(id) {
            editProject((state) => {
                const index = state.destinations.findIndex((destination) => destination.id === id);
                const keyframe = state.keyframes[id];
                if (index < 0 || !keyframe) return state;
                return { keyframes: { ...state.keyframes, [id]: resetSceneKeyframe(state.destinations, index, keyframe, state.tripCameraPreset) } };
            });
        },
        changeKeyframe(id, changes) {
            const fields = Object.keys(changes).sort();
            const group = fields.length === 1 && !['easing', 'holdMotion'].includes(fields[0]) ? ['keyframes', id, ...fields].join(':') : undefined;
            editProject((state) => {
                const keyframe = state.keyframes[id];
                if (!keyframe) return state;
                return { keyframes: { ...state.keyframes, [id]: { ...keyframe, ...changes } } };
            }, group);
        },
        setFlightEasing(ids, easing) {
            editProject((state) => {
                const affected = new Set(ids);
                let changed = false;
                const keyframes = { ...state.keyframes };
                for (const stop of state.destinations) {
                    if (!affected.has(stop.id)) continue;
                    const frame = keyframes[stop.id] ?? createKeyframe(stop);
                    if (frame.easing === easing) continue;
                    keyframes[stop.id] = { ...frame, easing };
                    changed = true;
                }
                return changed ? { keyframes } : state;
            });
        },
        applyPreset(id) {
            const preset = cameraPresets.find((option) => option.id === id);
            if (!preset) return;
            editProject((state) => ({
                keyframes: presetKeyframes(preset, state.destinations, state.keyframes),
                tripCameraPreset: undefined,
                earthZoomOpening: preset.earthZoomOpening,
            }));
        },
        applyTripCameraPreset(id) {
            if (!getTripCameraPreset(id)) return;
            editProject((state) => state.destinations.length < 2 ? state : {
                ...retimeCameraTrip(state, undefined, id), tripCameraPreset: id,
            });
        },
        changeTripDuration(seconds) {
            editProject((state) => retimeCameraTrip(state, seconds));
        },
        setEarthZoomOpening(earthZoomOpening) {
            editProject({ earthZoomOpening });
        },
        setNarration(update) {
            set((state) => ({ narration: update(state.narration) }));
        },
        addCallout,
        calloutActions,
        highlightActions: storyActions('highlights'),
        flowArrowActions: storyActions('flowArrows'),
        customPinActions: storyActions('customPins'),
        selectMapTheme(id) {
            editProject((state) => state.themeSettings.selectedId === id ? state : {
                themeSettings: { ...state.themeSettings, selectedId: id },
            });
        },
        saveMapTheme(draft, id) {
            editProject((state) => {
                const saved = state.themeSettings.customThemes.find((item) => item.id === id);
                const sameName = saved && saved.name.toLowerCase() === draft.name.toLowerCase();
                const theme = { ...draft, id: sameName ? saved.id : 'custom-' + crypto.randomUUID() };
                return {
                    themeSettings: {
                        ...state.themeSettings,
                        selectedId: theme.id,
                        customThemes: sameName
                            ? state.themeSettings.customThemes.map((item) => item.id === theme.id ? theme : item)
                            : [...state.themeSettings.customThemes, theme],
                    },
                };
            });
        },
        deleteMapTheme(id) {
            editProject((state) => ({
                themeSettings: {
                    ...state.themeSettings,
                    customThemes: state.themeSettings.customThemes.filter((item) => item.id !== id),
                    selectedId: state.themeSettings.selectedId === id ? defaultThemeSettings.selectedId : state.themeSettings.selectedId,
                },
            }));
        },
        changeThemeLayer(key, checked) {
            editProject((state) => ({
                themeSettings: { ...state.themeSettings, layers: { ...state.themeSettings.layers, [key]: checked } },
            }));
        },
        setLanguage(language) {
            editProject((state) => ({
                themeSettings: { ...state.themeSettings, language },
            }));
        },
        // A fresh studio opens on Add place; the Camera panel only appears
        // once there is a stop (or the user picks Camera explicitly).
        activeTool: 'place',
        selectedRouteId: undefined,
        selectedStopId: undefined,
        setActiveTool(activeTool) {
            set({ activeTool });
        },
        setSelectedRouteId(selectedRouteId) {
            set({ selectedRouteId });
        },
        setSelectedStopId(selectedStopId) {
            set({ selectedStopId });
        },
        projectId: undefined,
        projectKey: 0,
        isSignedIn: false,
        browserDraftSlot: 'primary',
        hydrated: false,
        saveStatus: 'idle',
        saveError: undefined,
        narrationAudioUrl: undefined,
        lastSavedJson: '',
        ...history.status(),
        undo: () => applyHistory('undo'),
        redo: () => applyHistory('redo'),
        endHistoryGroup: history.endGroup,
        setTitle(title) {
            editProject({ title }, 'title');
        },
        changeStory(update, group) {
            editProject((state) => ({ story: update(state.story ?? defaultStory()) }), group);
        },
        hydrate(signedIn, slot) {
            if (hydratePromise && hydratedSignedIn === signedIn) return hydratePromise;
            hydratedSignedIn = signedIn;
            hydratePromise = (async () => {
                // Signing in or out mid-session keeps the project on screen
                // but points future saves at the right place, so work just
                // built is not lost when the account state changes.
                if (get().hydrated) {
                    set({ isSignedIn: signedIn, browserDraftSlot: slot, projectId: undefined, lastSavedJson: '' });
                    return;
                }
                set({ isSignedIn: signedIn, browserDraftSlot: slot });
                const draft = readGuestDraft(slot);
                let loaded = false;
                if (signedIn) {
                    try {
                        const cloud = await fetchLatestProject();
                        if (cloud) {
                            loadProject(parseProjectData(cloud.data), cloud.id);
                            loaded = true;
                        }
                    } catch {
                        // Cloud unavailable — fall through to the guest draft.
                    }
                }
                if (!loaded && draft) {
                    loadProject(draft);
                    loaded = true;
                }
                if (!loaded) {
                    set((state) => ({ hydrated: true, projectKey: state.projectKey + 1 }));
                }
            })();
            return hydratePromise;
        },
        loadProject,
        loadTemplate(templateId) {
            const template = templates.find((item) => item.id === templateId);
            if (!template) return;
            // parseProjectData clones, so editing the loaded project never
            // mutates the shared template definition.
            loadProject(parseProjectData(template.project), undefined, false);
            set({ makeItYours: { templateId, swapped: [] } });
        },
        makeItYours: undefined,
        swapStop(id, place) {
            editProject((state) => swapStop(state, id, place));
            set((state) => state.makeItYours && !state.makeItYours.swapped.includes(id)
                ? { makeItYours: { ...state.makeItYours, swapped: [...state.makeItYours.swapped, id] } } : {});
        },
        finishMakeItYours() {
            set({ makeItYours: undefined });
        },
        saveProject,
        async uploadNarrationAudio(file) {
            if (isBundledNarration(get().narrationAudioUrl)) set({ narrationAudioUrl: undefined });
            if (!get().isSignedIn) return false;
            const projectKey = get().projectKey;
            let projectId = get().projectId;
            if (!projectId) {
                const saved = await get().saveProject();
                if (!saved || get().projectKey !== projectKey) return false;
                projectId = get().projectId;
                if (!projectId) return false;
            }
            try {
                const { url } = await uploadCloudNarration(projectId, file);
                if (get().projectKey !== projectKey || get().projectId !== projectId) return false;
                set({ narrationAudioUrl: url });
                return true;
            } catch {
                if (get().projectKey === projectKey && get().projectId === projectId) {
                    set({ saveStatus: 'error', saveError: 'The narration could not be uploaded to your account.' });
                }
                return false;
            }
        },
    };
});
