import { Head, usePage } from '@inertiajs/react';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CalloutPanel from '@/components/mapcine/studio/CalloutPanel';
import CameraPanel from '@/components/mapcine/studio/CameraPanel';
import DestinationsPanel from '@/components/mapcine/studio/DestinationsPanel';
import ExportDialog from '@/components/mapcine/studio/ExportDialog';
import FlowArrowPanel from '@/components/mapcine/studio/FlowArrowPanel';
import HighlightPanel from '@/components/mapcine/studio/HighlightPanel';
import RoutePanel from '@/components/mapcine/studio/RoutePanel';
import StudioCanvas from '@/components/mapcine/studio/StudioCanvas';
import StudioShell from '@/components/mapcine/studio/StudioShell';
import PlaceSearch from '@/components/mapcine/studio/PlaceSearch';
import StudioTimeline from '@/components/mapcine/studio/StudioTimeline';
import type { TimelineSelection } from '@/components/mapcine/studio/StudioTimeline';
import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';
import StudioTopBar from '@/components/mapcine/studio/StudioTopBar';
import type { EditorAppearance } from '@/components/mapcine/studio/StudioTopBar';
import ThemePanel from '@/components/mapcine/studio/ThemePanel';
import type { CameraPresetId } from '@/data/camera-presets';
import { compositionSize } from '@/data/video-frame';
import { describeTripCameraStyle, durationBounds } from '@/data/trip-pacing';
import type { TripCameraPresetId } from '@/data/trip-pacing';
import { aspectRatios, placeZoom } from '@/data/map';
import type { SelectionMode } from '@/data/map';
import { previewRoutes } from '@/data/routes';
import { isBundledNarration, poipetTemplateId } from '@/data/templates';
import { builtInThemes, persistThemeSettings } from '@/data/themes';
import type { CustomThemeDraft, ThemeLayers } from '@/data/themes';
import { buildTimeline, cameraAtTime } from '@/data/timeline';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { useNarration } from '@/hooks/use-narration';
import { getRoutingResult, useRoutedGeometry } from '@/hooks/use-routed-geometry';
import { useStoryTools } from '@/hooks/use-story-tools';
import { useStudioHistory } from '@/hooks/use-studio-history';
import { draftNarrationDatabases, readGuestDraft, resolveBrowserDraft, startAutosave } from '@/stores/project-autosave';
import { useStudioStore } from '@/stores/studio-store';
import type { CameraEasing, HoldMotion, KeyframeChanges } from '@/types/project';

const editorAppearanceKey = 'mapcine.studio.appearance.v1';

export default function Studio() {
    // The trip, theme, and project state live in the Zustand store. The page
    // keeps only playback state (playing, time) and transient UI state
    // (tool previews, errors) as local React state.
    const {
        destinations, routes, destinationActions, changeRoute,
        keyframes, tripCameraPreset, changeKeyframe, setFlightEasing, applyPreset, applyTripCameraPreset, changeTripDuration, earthZoomOpening, setEarthZoomOpening,
        narration, setNarration, reorderStop, splitBlock, highlights, callouts, flowArrows, customPins,
        themeSettings, setLanguage, hydrate, uploadNarrationAudio,
        selectMapTheme: storeSelectMapTheme, saveMapTheme: storeSaveMapTheme,
        deleteMapTheme: storeDeleteMapTheme, changeThemeLayer: storeChangeThemeLayer,
    } = useStudioStore();
    const activeTool = useStudioStore((state) => state.activeTool);
    const setActiveTool = useStudioStore((state) => state.setActiveTool);
    const selectedRouteId = useStudioStore((state) => state.selectedRouteId);
    const setSelectedRouteId = useStudioStore((state) => state.setSelectedRouteId);
    const selectedStopId = useStudioStore((state) => state.selectedStopId);
    const setSelectedStopId = useStudioStore((state) => state.setSelectedStopId);
    const projectKey = useStudioStore((state) => state.projectKey);
    const title = useStudioStore((state) => state.title);
    const narrationAudioUrl = useStudioStore((state) => state.narrationAudioUrl);
    const isSignedIn = useStudioStore((state) => state.isSignedIn);
    const { props: { auth: { user } }, url } = usePage();
    const params = new URLSearchParams(url.split('?')[1]);
    const templatePreview = params.get('template') === poipetTemplateId;
    const previousDraft = params.get('draft') === 'previous';
    const localOnly = previousDraft || params.get('draft') === 'local' || (!templatePreview && params.get('design') === 'preview');
    const [draftSlot] = useState(() => resolveBrowserDraft(previousDraft));
    const [browserDraftLinks, setBrowserDraftLinks] = useState({ local: false, previous: false });
    const [tracksExpanded, setTracksExpanded] = useState(templatePreview);
    const [appearance, setAppearance] = useState<EditorAppearance>('light');
    const [mode, setMode] = useState<SelectionMode>('Pin');
    const [aspect, setAspect] = useState(aspectRatios[0]);
    const [exporting, setExporting] = useState(false);
    const composition = useMemo(() => compositionSize(aspect), [aspect]);
    const [exportOpen, setExportOpen] = useState(false);
    const [panelsCollapsed, setPanelsCollapsed] = useState(false);
    const [searchRequest, setSearchRequest] = useState(0);
    const [presetPreview, setPresetPreview] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [playbackError, setPlaybackError] = useState(false);
    const [time, setTime] = useState(0);
    const [themeStorageUnavailable, setThemeStorageUnavailable] = useState(false);
    const [themePreview, setThemePreview] = useState<CustomThemeDraft>();
    const [historyFrameVersion, setHistoryFrameVersion] = useState(0);
    const [terrainError, setTerrainError] = useState(false);
    const themeOptions = useMemo(() => [...builtInThemes, ...themeSettings.customThemes], [themeSettings.customThemes]);
    const selectedTheme = themeOptions.find(({ id }) => id === themeSettings.selectedId) ?? builtInThemes[1];
    const mapTheme = useMemo(() => themePreview ? { ...themePreview, id: selectedTheme.id, name: selectedTheme.name } : selectedTheme,
        [themePreview, selectedTheme]);
    const currentTime = useRef(0);
    const previousStopCount = useRef(0);
    const camera = useRef<StudioCameraHandle>(null);
    const audio = useNarration(
        (metadata) => setNarration(() => metadata),
        (file) => { void uploadNarrationAudio(file); },
        draftNarrationDatabases[draftSlot],
        {
            transient: templatePreview,
            restoreKey: projectKey,
            canPersist: () => !useStudioStore.getState().isSignedIn,
            canRestore: ({ filename }) => {
                const state = useStudioStore.getState();
                return !state.projectId && !state.narrationAudioUrl && state.narration?.filename === filename;
            },
        },
    );
    const routing = useRoutedGeometry(destinations, routes);
    const trip = useMemo(() => ({ destinations, routes, keyframes, earthZoomOpening, highlights, callouts, flowArrows, customPins }),
        [destinations, routes, keyframes, earthZoomOpening, highlights, callouts, flowArrows, customPins]);
    const timeline = useMemo(() => buildTimeline(trip, composition), [trip, composition]);
    const tripCameraStyle = useMemo(() => describeTripCameraStyle(tripCameraPreset, destinations, keyframes), [tripCameraPreset, destinations, keyframes]);
    const pacingBounds = useMemo(() => durationBounds({ ...trip, narration }), [trip, narration]);
    const playbackSignature = useMemo(
        () => JSON.stringify(timeline.cameraBlocks),
        [timeline],
    );
    const selectedStop = destinations.find(({ id }) => id === selectedStopId) ?? destinations[0];
    const motionStop = timeline.stops.find(({ destination }) => destination.id === selectedStop?.id);
    const selectedKeyframe = motionStop?.keyframe;
    const flights = timeline.stops.flatMap(({ flight }) => flight ? [flight] : []);
    const firstEasing = flights[0]?.easing;
    const allFlightEasing = flights.every(({ easing }) => easing === firstEasing) ? firstEasing : undefined;
    const stopIndex = timeline.stops.findIndex(({ destination }) => destination.id === selectedStop?.id);
    const previousStop = timeline.stops[stopIndex - 1]?.destination;
    const flightLabel = motionStop?.flight
        ? previousStop ? `Into ${motionStop.destination.name} from ${previousStop.name}` : `Earth zoom into ${motionStop.destination.name}`
        : undefined;
    const selectedRoute = activeTool === 'route' ? routes.find(({ id }) => id === selectedRouteId) : undefined;
    const routePreview = useMemo(
        () => previewRoutes(destinations, routes.filter(({ kind }) => kind === 'Route'), (route) => getRoutingResult(route, routing)?.geometry),
        [destinations, routes, routing],
    );
    const story = useStoryTools({
        timeline, tool: activeTool, time, playing, stopId: selectedStop?.id, selectedRoute,
        onStopSelect: setSelectedStopId, onSeek: seekTo, onPause: () => camera.current?.stop(),
    });

    const history = useStudioHistory({
        beforeApply: () => {
            camera.current?.stop();
            setThemePreview(undefined);
            story.canvas.onCancel();
            story.clearPreview();
        },
        afterApply: () => setHistoryFrameVersion((version) => version + 1),
    });

    useEffect(() => {
        try {
            setAppearance(window.localStorage.getItem(editorAppearanceKey) === 'dark' ? 'dark' : 'light');
        } catch { /* The editor still supports a session-only choice. */ }
        const onStorage = (event: StorageEvent) => {
            if (event.key === editorAppearanceKey || event.key === null) setAppearance(event.newValue === 'dark' ? 'dark' : 'light');
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    function toggleAppearance() {
        const next = appearance === 'light' ? 'dark' : 'light';
        setAppearance(next);
        try { window.localStorage.setItem(editorAppearanceKey, next); }
        catch { /* Keep the preference for this session when storage is unavailable. */ }
    }

    // Load the saved project (cloud for signed-in users, browser draft for
    // guests) and start the debounced guest autosave.
    useEffect(() => {
        if (templatePreview) {
            useStudioStore.getState().loadTemplate(poipetTemplateId);
            setTracksExpanded(true);
            return;
        }
        const stopAutosave = startAutosave(useStudioStore);
        void hydrate(!localOnly && !!user, draftSlot);
        return stopAutosave;
    }, [hydrate, draftSlot, localOnly, templatePreview, user]);

    useEffect(() => {
        setBrowserDraftLinks({
            local: !!(readGuestDraft('primary') || readGuestDraft('previous')),
            previous: draftSlot === 'primary' && !!readGuestDraft('previous'),
        });
    }, [draftSlot]);

    // When a project loads, sync the narration audio: no narration clears
    // the track; a cloud URL fetches it back; a guest project relies on the
    // IndexedDB restore in use-narration.
    useEffect(() => {
        if (projectKey === 0) return;
        if (!narration) {
            audio.clear();
            return;
        }
        // Built-in narration is shared app media, not a recording from the draft.
        const bundled = isBundledNarration(narrationAudioUrl);
        if (narrationAudioUrl && (bundled || isSignedIn)) {
            audio.clear();
            void audio.loadRemote(narrationAudioUrl, narration);
        }
        // Runs when a project (or template) loads, not on every narration edit.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectKey]);

    useEffect(() => {
        if (!templatePreview) setThemeStorageUnavailable(!persistThemeSettings(themeSettings));
    }, [templatePreview, themeSettings]);

    // A fresh studio opens on Add place, not on the Camera panel's disabled
    // controls; clearing or removing the last stop returns there too. An
    // explicit Camera pick with no stops is left alone.
    useEffect(() => {
        if (previousStopCount.current > 0 && destinations.length === 0) setActiveTool('place');
        previousStopCount.current = destinations.length;
    }, [destinations.length]);

    function selectMapTheme(id: string) {
        if (id === selectedTheme.id) return;
        setThemePreview(undefined);
        storeSelectMapTheme(id);
    }

    function saveMapTheme(draft: CustomThemeDraft, id?: string) {
        setThemePreview(undefined);
        storeSaveMapTheme(draft, id);
    }

    function deleteMapTheme(id: string) {
        if (selectedTheme.id === id) setThemePreview(undefined);
        storeDeleteMapTheme(id);
    }

    function changeThemeLayer(key: keyof ThemeLayers, checked: boolean) {
        if (key === 'terrain') setTerrainError(false);
        storeChangeThemeLayer(key, checked);
    }

    function updateTime(seconds: number, running: boolean, seek = false) {
        currentTime.current = seconds;
        setTime(seconds);
        story.clearPreview();
        audio.sync(seconds, running, seek);
    }

    function seekTo(seconds: number) {
        camera.current?.stop();
        const next = Math.max(0, Math.min(timeline.total, seconds));
        updateTime(next, false, true);
        const frame = cameraAtTime(trip, next, timeline);
        if (frame) camera.current?.seek(frame);
    }

    const timingChanged = useEffectEvent(() => {
        camera.current?.stop();
        if (currentTime.current > timeline.total) seekTo(timeline.total);
    });
    // Stop or retime the running transport before a timeline edit is painted.
    useLayoutEffect(() => timingChanged(), [playbackSignature, timeline.total]);

    const refreshHistoryFrame = useEffectEvent(() => seekTo(currentTime.current));
    useLayoutEffect(() => { if (historyFrameVersion) refreshHistoryFrame(); }, [historyFrameVersion]);

    const focusPreset = useEffectEvent(() => {
        if (selectedStop && selectedKeyframe) camera.current?.focus(selectedStop, selectedKeyframe, false);
    });
    useEffect(() => { if (presetPreview) focusPreset(); }, [presetPreview]);

    let routingStatus: 'pending' | 'fallback' | undefined;
    if (selectedRoute?.kind === 'Route' && (selectedRoute.travelMode === 'Drive' || selectedRoute.travelMode === 'Walk')) {
        const result = getRoutingResult(selectedRoute, routing);
        routingStatus = result ? (result.geometry ? undefined : 'fallback') : 'pending';
    }

    // Opens and focuses the sidebar place search. Used by
    // the empty Destinations panel, the Add place rail item, and Preview when
    // there is nothing to play yet. Like switching tools from the rail, it
    // stops playback and drops any in-progress story draft.
    function requestSearch() {
        setPanelsCollapsed(false);
        camera.current?.stop();
        story.closeTool();
        setActiveTool('place');
        setMode('Pin');
        setSearchRequest((count) => count + 1);
    }

    function selectTool(tool: StudioToolId) {
        setPanelsCollapsed(false);
        if (tool !== 'camera') camera.current?.stop();
        if (tool !== activeTool) story.closeTool();
        if (tool !== 'theme') setThemePreview(undefined);
        setActiveTool(tool);
        if (tool === 'place') {
            setMode('Pin');
            setSearchRequest((count) => count + 1);
        }
    }

    function backToItinerary() {
        camera.current?.stop();
        setSelectedRouteId(undefined);
        setThemePreview(undefined);
        story.closeTool();
        setMode('Pin');
        setSearchRequest(0);
        setActiveTool('place');
    }

    function selectRoute(id: string) {
        setPanelsCollapsed(false);
        camera.current?.stop();
        if (activeTool !== 'route') story.closeTool();
        setThemePreview(undefined);
        setSelectedRouteId(id);
        setActiveTool('route');
    }

    function selectStop(id: string) {
        const stop = timeline.stops.find(({ destination }) => destination.id === id);
        if (!stop) return;

        camera.current?.stop();
        setSelectedStopId(id);
        updateTime(stop.hold.start, false, true);
        camera.current?.focus(stop.destination, stop.keyframe, true);
    }

    function selectTimelineBlock(lane: TimelineSelection['lane'], id: string) {
        setPanelsCollapsed(false);
        setThemePreview(undefined);
        if (lane === 'route') {
            selectRoute(id);
            return;
        }
        if (lane === 'highlight' || lane === 'callout') {
            setActiveTool(lane);
            story.select(lane, id);
            return;
        }
        camera.current?.stop();
        story.closeTool();
        setActiveTool('camera');
        setSelectedStopId(id);
    }

    function editKeyframe(changes: KeyframeChanges) {
        if (!selectedStop || !selectedKeyframe) return;

        changeKeyframe(selectedStop.id, changes);
        camera.current?.focus(selectedStop, { ...selectedKeyframe, ...changes }, false);
    }

    function showMotionSample(span: { start: number; end: number }, fraction: number) {
        camera.current?.stop();
        currentTime.current = span.start + (span.end - span.start) * fraction;
        setHistoryFrameVersion((version) => version + 1);
    }

    function changeEasing(easing: CameraEasing, all: boolean) {
        const flight = motionStop?.flight ?? (all ? flights[0] : undefined);
        if (!flight) return;
        setFlightEasing(all ? flights.map(({ destinationId }) => destinationId) : [flight.destinationId], easing);
        if (!motionStop?.flight) setSelectedStopId(flight.destinationId);
        showMotionSample(flight, .34);
    }

    function changeHoldMotion(holdMotion: HoldMotion) {
        if (!motionStop) return;
        changeKeyframe(motionStop.destination.id, { holdMotion });
        if (motionStop.hold.end > motionStop.hold.start) showMotionSample(motionStop.hold, .38);
    }

    function previewMotion(kind: 'flight' | 'hold') {
        const span = motionStop?.[kind];
        if (span && span.end > span.start) playRange(span.start, span.end);
    }

    function selectPreset(id: CameraPresetId) {
        applyPreset(id);
        setPresetPreview((request) => request + 1);
    }

    function selectTripPreset(id: TripCameraPresetId) {
        camera.current?.stop();
        applyTripCameraPreset(id);
        currentTime.current = 0;
        setTime(0);
        audio.sync(0, false, true);
        setPresetPreview((request) => request + 1);
    }

    function setTotalDuration(seconds: number) {
        camera.current?.stop();
        changeTripDuration(seconds);
        setHistoryFrameVersion((version) => version + 1);
    }

    function changeAspect(next: typeof aspect) {
        if (next === aspect) return;
        camera.current?.stop();
        setAspect(next);
        if (currentTime.current > 0 || playing) setHistoryFrameVersion((version) => version + 1);
    }

    function playTrip() {
        playRange(currentTime.current < timeline.total ? currentTime.current : 0, timeline.total);
    }

    function playRange(start: number, end: number) {
        if (!camera.current || playing || end <= start) return;

        setPlaybackError(false);
        setPlaying(true);
        camera.current.play({
            trip,
            timeline,
            from: start,
            to: end,
            onTime: (seconds) => updateTime(seconds, seconds < end),
            onFinish: (failed) => {
                audio.sync(currentTime.current, false, true);
                setPlaying(false);
                setPlaybackError(failed);
            },
        });
    }

    // Header Preview is the same transport as the timeline: pause while it
    // plays, resume from the stopped playhead (or restart from 0 after the
    // end) when it does not, and open the place search when there is
    // nothing to play yet.
    function togglePreview() {
        if (playing) {
            camera.current?.stop();
            return;
        }
        if (timeline.total <= 0) {
            requestSearch();
            return;
        }
        playTrip();
    }

    let selection: TimelineSelection | undefined;
    if (selectedRoute) selection = { lane: 'route', id: selectedRoute.id };
    else if (activeTool === 'camera' && selectedStop) selection = { lane: 'camera', id: selectedStop.id };
    else if (activeTool === 'highlight' && story.highlight) selection = { lane: 'highlight', id: story.highlight.id };
    else if (activeTool === 'callout' && story.callout) selection = { lane: 'callout', id: story.callout.id };

    const inspector = (
        <>
            {activeTool === 'place' && (
                <PlaceSearch
                    key={searchRequest}
                    autoFocus={searchRequest > 0}
                    quickAdd
                    placeholder={destinations.length ? 'Add another stop' : 'Find a place or coordinates'}
                    disabled={false}
                    getCenter={() => undefined}
                    onSelect={() => {}}
                    onAdd={(place, name) => {
                        const [lng, lat] = place.geometry.coordinates;
                        camera.current?.stop();
                        destinationActions.add({ lng, lat, name, zoom: placeZoom[place.properties.type ?? ''] ?? 14 });
                        const next = useStudioStore.getState();
                        const added = next.destinations.length > destinations.length && next.destinations.at(-1);
                        if (added) camera.current?.focus(added, next.keyframes[added.id], true);
                    }}
                />
            )}
            {activeTool === 'place' && <DestinationsPanel destinations={destinations} actions={destinationActions} />}
            {activeTool === 'camera' && (
                <CameraPanel
                    destinations={destinations}
                    selected={selectedKeyframe}
                    earthZoomOpening={earthZoomOpening}
                    playing={playing}
                    playbackError={playbackError}
                    onSelect={selectStop}
                    onChange={editKeyframe}
                    flightLabel={flightLabel}
                    flightCount={flights.length}
                    allFlightEasing={allFlightEasing}
                    onFlightEasing={changeEasing}
                    onHoldMotion={changeHoldMotion}
                    onPreviewMotion={previewMotion}
                    onPreset={selectPreset}
                    onTripPreset={selectTripPreset}
                    tripCameraStyle={tripCameraStyle}
                    duration={timeline.total}
                    durationBounds={pacingBounds}
                    hasNarration={!!narration}
                    onDuration={setTotalDuration}
                    onEarthZoom={setEarthZoomOpening}
                    onPlay={playTrip}
                    onStop={() => camera.current?.stop()}
                />
            )}
            {activeTool === 'highlight' && <HighlightPanel {...story.highlightPanel} />}
            {activeTool === 'callout' && <CalloutPanel {...story.calloutPanel} />}
            {activeTool === 'theme' && (
                <ThemePanel key={selectedTheme.id} selected={selectedTheme} customThemes={themeSettings.customThemes}
                    layers={themeSettings.layers}
                    storageUnavailable={themeStorageUnavailable} terrainError={terrainError}
                    onSelect={selectMapTheme} onSave={saveMapTheme} onDelete={deleteMapTheme} onPreview={setThemePreview}
                    onLayer={changeThemeLayer} />
            )}
            {(activeTool === 'route' || (routes.length > 0 && activeTool === 'place')) && (
                <RoutePanel
                    key={selectedRoute?.id ?? 'entries'}
                    destinations={destinations}
                    routes={routes}
                    selected={selectedRoute}
                    routingStatus={routingStatus}
                    onSelect={selectRoute}
                    onBack={() => setSelectedRouteId(undefined)}
                    onChange={changeRoute}
                />
            )}
            {selectedRoute && <FlowArrowPanel {...story.flowArrowPanel} />}
        </>
    );
    const canvas = (
        <StudioCanvas
            destinations={destinations}
            destinationActions={destinationActions}
            routePreview={routePreview}
            mode={mode}
            onModeChange={setMode}
            onRouteSelect={selectRoute}
            cameraRef={camera}
            playing={playing || exporting}
            time={time}
            aspect={aspect}
            onAspectChange={changeAspect}
            frame={composition}
            theme={mapTheme}
            themeOptions={themeOptions}
            themeLayers={themeSettings.layers}
            labelLanguage={themeSettings.language}
            onThemeChange={selectMapTheme}
            onTerrainError={() => {
                changeThemeLayer('terrain', false);
                setTerrainError(true);
            }}
            story={exporting ? { ...story.canvas, previewId: undefined, draft: [], shape: undefined } : story.canvas}
        />
    );
    const timelineEditor = (
        <StudioTimeline
            timeline={timeline}
            tripCameraStyle={tripCameraStyle}
            tracksExpanded={tracksExpanded}
            onToggleTracks={() => setTracksExpanded((open) => !open)}
            time={time}
            playing={playing}
            selection={selection}
            narration={narration}
            audio={audio}
            onSelect={selectTimelineBlock}
            onPlay={playTrip}
            onPause={() => camera.current?.stop()}
            onSeek={seekTo}
            onReorder={reorderStop}
            onStoryTiming={story.changeTiming}
            onTrim={(lane, id, duration) => {
                if (lane === 'route') changeRoute(id, { duration });
                else changeKeyframe(id, { holdSeconds: duration });
            }}
            onSplit={(lane, id) => {
                camera.current?.stop();
                const newId = splitBlock(lane, id, currentTime.current);
                if (!newId) return;
                if (lane === 'camera') setSelectedStopId(newId);
                else {
                    const source = routes.find((route) => route.id === id);
                    if (source) setSelectedRouteId(`${source.fromId}:${newId}`);
                }
            }}
        />
    );

    return (
        <div data-appearance={appearance} className="mc-studio flex min-h-screen flex-col overflow-x-clip">
            <Head title="Studio" />
            <StudioTopBar
                alternateDraft={previousDraft ? 'previous' : localOnly ? 'local' : undefined}
                showLocalDraft={!!user && !localOnly && browserDraftLinks.local}
                showPreviousDraft={!previousDraft && browserDraftLinks.previous}
                templatePreview={templatePreview}
                appearance={appearance}
                onToggleAppearance={toggleAppearance}
                language={themeSettings.language}
                onLanguageChange={setLanguage}
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                onUndo={history.undo}
                onRedo={history.redo}
                onTemplateLoaded={(id) => { if (id === poipetTemplateId) setTracksExpanded(true); }}
                onExport={() => setExportOpen(true)}
                canExport={timeline.total > 0}
                playing={playing}
                canPreview={timeline.total > 0}
                onPreview={togglePreview}
            />
            <StudioShell tool={activeTool} stopCount={destinations.length} collapsed={panelsCollapsed} tracksExpanded={tracksExpanded}
                onCollapse={() => setPanelsCollapsed((collapsed) => !collapsed)}
                onTool={selectTool} onBack={backToItinerary} onSearch={requestSearch} inspector={inspector} canvas={canvas} timeline={timelineEditor} />
            {exportOpen ? (
                <ExportDialog
                    trip={trip}
                    timeline={timeline}
                    cameraRef={camera}
                    aspect={aspect}
                    composition={composition}
                    title={title}
                    narrationFilename={audio.getAudioBlob() ? narration?.filename : undefined}
                    getNarrationBlob={() => audio.getAudioBlob()}
                    onExportingChange={(running) => {
                        if (running) {
                            camera.current?.stop();
                            story.clearPreview();
                        }
                        setExporting(running);
                    }}
                    onTimeChange={(seconds) => { currentTime.current = seconds; setTime(seconds); }}
                    onClose={() => setExportOpen(false)}
                />
            ) : null}
        </div>
    );
}
