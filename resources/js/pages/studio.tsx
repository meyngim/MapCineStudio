import { Head } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import CalloutPanel from '@/components/mapcine/studio/CalloutPanel';
import AdvancedDrawer from '@/components/mapcine/studio/AdvancedDrawer';
import CameraPanel from '@/components/mapcine/studio/CameraPanel';
import SceneCameraOverlay from '@/components/mapcine/studio/SceneCameraOverlay';
import ScenesPanel from '@/components/mapcine/studio/ScenesPanel';
import DestinationsPanel from '@/components/mapcine/studio/DestinationsPanel';
import ExportDialog from '@/components/mapcine/studio/ExportDialog';
import FlowArrowPanel from '@/components/mapcine/studio/FlowArrowPanel';
import HighlightPanel from '@/components/mapcine/studio/HighlightPanel';
import RoutePanel from '@/components/mapcine/studio/RoutePanel';
import StudioCanvas from '@/components/mapcine/studio/StudioCanvas';
import StudioShell from '@/components/mapcine/studio/StudioShell';
import StartScreen from '@/components/mapcine/studio/StartScreen';
import GuideStrip from '@/components/mapcine/studio/GuideStrip';
import ShortcutsDialog from '@/components/mapcine/studio/ShortcutsDialog';
import PlaceSearch from '@/components/mapcine/studio/PlaceSearch';
import StudioTimeline from '@/components/mapcine/studio/StudioTimeline';
import type { TimelineSelection } from '@/components/mapcine/studio/StudioTimeline';
import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';
import StudioTopBar from '@/components/mapcine/studio/StudioTopBar';
import ThemePanel from '@/components/mapcine/studio/ThemePanel';
import { compositionSize } from '@/data/video-frame';
import { describeTripCameraStyle, durationBounds } from '@/data/trip-pacing';
import { aspectRatios, placeZoom } from '@/data/map';
import type { PlaceResult, SelectionMode } from '@/data/map';
import { previewRoutes } from '@/data/routes';
import { poipetTemplateId } from '@/data/templates';
import { buildTimeline } from '@/data/timeline';
import { useCameraEditing } from '@/hooks/use-camera-editing';
import { useEditorAppearance } from '@/hooks/use-editor-appearance';
import { useNarration } from '@/hooks/use-narration';
import { usePlayback } from '@/hooks/use-playback';
import { useProjectLoader, useStudioRoute } from '@/hooks/use-project-loader';
import { useSceneEditing } from '@/hooks/use-scene-editing';
import { useSceneStrip } from '@/hooks/use-scene-strip';
import { useEditorPreferences } from '@/stores/editor-preferences';
import { useUiLanguage } from '@/hooks/use-ui-language';
import SceneStrip from '@/components/mapcine/studio/SceneStrip';
import MusicPanel from '@/components/mapcine/studio/MusicPanel';
import StoryLayer from '@/components/mapcine/studio/StoryLayer';
import TitlesPanel from '@/components/mapcine/studio/TitlesPanel';
import MakeItYoursPanel from '@/components/mapcine/studio/MakeItYoursPanel';
import { useMusic } from '@/hooks/use-music';
import { getRoutingResult, useRoutedGeometry } from '@/hooks/use-routed-geometry';
import { useStoryTools } from '@/hooks/use-story-tools';
import { useThemeControls } from '@/hooks/use-theme-controls';
import { useStudioHistory } from '@/hooks/use-studio-history';
import { useStudioShortcuts } from '@/hooks/use-studio-shortcuts';
import { draftNarrationDatabases } from '@/stores/project-autosave';
import { useStudioStore } from '@/stores/studio-store';

export default function Studio() {
    // The trip, theme, and project state live in the Zustand store. Playback
    // lives in hooks/use-playback.ts. The page keeps transient UI state
    // (tool previews, errors) as local React state.
    const {
        destinations, routes, destinationActions, changeRoute,
        keyframes, tripCameraPreset, changeKeyframe, earthZoomOpening, setEarthZoomOpening,
        narration, setNarration, reorderStop, splitBlock, highlights, callouts, flowArrows, customPins,
        themeSettings, setLanguage, uploadNarrationAudio,
    } = useStudioStore();
    const activeTool = useStudioStore((state) => state.activeTool);
    const setActiveTool = useStudioStore((state) => state.setActiveTool);
    const selectedRouteId = useStudioStore((state) => state.selectedRouteId);
    const setSelectedRouteId = useStudioStore((state) => state.setSelectedRouteId);
    const selectedStopId = useStudioStore((state) => state.selectedStopId);
    const setSelectedStopId = useStudioStore((state) => state.setSelectedStopId);
    const projectKey = useStudioStore((state) => state.projectKey);
    const hydrated = useStudioStore((state) => state.hydrated);
    const title = useStudioStore((state) => state.title);
    const makeItYours = useStudioStore((state) => !!state.makeItYours);
    const { user, templatePreview, previousDraft, localOnly, draftSlot } = useStudioRoute();
    // The scene storyboard is the default; the track timeline opens for template
    // previews and for people who turned on Advanced settings.
    const [tracksExpanded, setTracksExpanded] = useState(() => templatePreview || useEditorPreferences.getState().advanced);
    const { appearance, toggleAppearance } = useEditorAppearance();
    const uiLanguage = useUiLanguage();
    const [mode, setMode] = useState<SelectionMode>('Pin');
    const [aspect, setAspect] = useState(aspectRatios[0]);
    const [exporting, setExporting] = useState(false);
    const composition = useMemo(() => compositionSize(aspect), [aspect]);
    const [exportOpen, setExportOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    // Getting-started progress: which later steps the user has tried this session.
    const [lookOpened, setLookOpened] = useState(false);
    const [hasPlayed, setHasPlayed] = useState(false);
    const [hasOpenedExport, setHasOpenedExport] = useState(false);
    const [panelsCollapsed, setPanelsCollapsed] = useState(false);
    const [searchRequest, setSearchRequest] = useState(0);
    const {
        themeOptions, selectedTheme, mapTheme, storageUnavailable: themeStorageUnavailable, terrainError,
        setThemePreview, clearThemePreview, selectMapTheme, saveMapTheme, deleteMapTheme, changeThemeLayer, failTerrain,
    } = useThemeControls(templatePreview);
    const previousStopCount = useRef(0);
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
    // Playback must clear story previews when the playhead jumps, but the story
    // hook needs playback's time. The ref breaks that cycle.
    const clearStoryPreview = useRef<() => void>(() => undefined);
    const {
        camera, currentTime, time, playing, playbackError, seekTo, updateTime, playRange, playTrip,
        stop: stopPlayback, togglePlayback, sampleAt, setExportTime, resetToStart, requestFrameRefresh,
    } = usePlayback({ trip, timeline, audio, onTimeJump: () => clearStoryPreview.current() });
    const selectedStop = destinations.find(({ id }) => id === selectedStopId) ?? destinations[0];
    const {
        selectedKeyframe, flights, allFlightEasing, flightLabel,
        editKeyframe, changeEasing, changeHoldMotion, previewMotion, selectPreset, selectTripPreset, setTotalDuration,
    } = useCameraEditing({
        timeline, camera, selectedStop, onSelectStop: setSelectedStopId, stopPlayback, playRange, sampleAt, resetToStart, requestFrameRefresh,
    });
    const scenes = useSceneEditing({
        timeline, camera, active: activeTool === 'camera', playing, selectedId: selectedStop?.id, onSelectId: setSelectedStopId,
        updateTime, playRange,
        onShotStyle: (style) => (style.kind === 'trip' ? selectTripPreset(style.id) : selectPreset(style.id)),
    });
    const sceneStrip = useSceneStrip({
        activeTool, stopPlayback, onSearch: requestSearch, onOpenScene: (id) => selectTimelineBlock('camera', id),
    });
    const selectedRoute = activeTool === 'route' ? routes.find(({ id }) => id === selectedRouteId) : undefined;
    const routePreview = useMemo(
        () => previewRoutes(destinations, routes.filter(({ kind }) => kind === 'Route'), (route) => getRoutingResult(route, routing)?.geometry),
        [destinations, routes, routing],
    );
    const story = useStoryTools({
        timeline, tool: activeTool, time, playing, stopId: selectedStop?.id, selectedRoute,
        onStopSelect: setSelectedStopId, onSeek: seekTo, onPause: stopPlayback,
    });
    clearStoryPreview.current = story.clearPreview;
    const music = useMusic({ time, playing: playing && !exporting, total: timeline.total, narrationPeaks: audio.peaks });

    const history = useStudioHistory({
        beforeApply: () => {
            stopPlayback();
            clearThemePreview();
            story.canvas.onCancel();
            story.clearPreview();
        },
        afterApply: requestFrameRefresh,
    });

    const { browserDraftLinks } = useProjectLoader({
        user, templatePreview, previousDraft, localOnly, draftSlot, audio,
        onTemplatePreview: () => setTracksExpanded(true),
    });

    // A fresh studio opens on Add place, not on the Camera panel's disabled
    // controls; clearing or removing the last stop returns there too. An
    // explicit Camera pick with no stops is left alone.
    useEffect(() => {
        if (previousStopCount.current > 0 && destinations.length === 0) setActiveTool('place');
        previousStopCount.current = destinations.length;
    }, [destinations.length]);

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
        if (tool === 'theme' || tool === 'camera') setLookOpened(true);
        if (tool !== 'camera') camera.current?.stop();
        if (tool !== activeTool) story.closeTool();
        if (tool !== 'theme') clearThemePreview();
        setActiveTool(tool);
        if (tool === 'place') {
            setMode('Pin');
            setSearchRequest((count) => count + 1);
        }
        // Opening Scenes shows the selected scene on the map, ready to frame.
        if (tool === 'camera' && tool !== activeTool && selectedStop && !playing) scenes.selectScene(selectedStop.id);
    }

    function backToItinerary() {
        camera.current?.stop();
        setSelectedRouteId(undefined);
        clearThemePreview();
        story.closeTool();
        setMode('Pin');
        setSearchRequest(0);
        setActiveTool('place');
    }

    function selectRoute(id: string) {
        setPanelsCollapsed(false);
        camera.current?.stop();
        if (activeTool !== 'route') story.closeTool();
        clearThemePreview();
        setSelectedRouteId(id);
        setActiveTool('route');
    }

    function selectTimelineBlock(lane: TimelineSelection['lane'], id: string) {
        setPanelsCollapsed(false);
        clearThemePreview();
        if (lane === 'route') {
            selectRoute(id);
            return;
        }
        if (lane === 'highlight' || lane === 'callout') {
            setActiveTool(lane);
            story.select(lane, id);
            return;
        }
        story.closeTool();
        setActiveTool('camera');
        scenes.selectScene(id);
    }

    function changeAspect(next: typeof aspect) {
        if (next === aspect) return;
        stopPlayback();
        setAspect(next);
        if (currentTime.current > 0 || playing) requestFrameRefresh();
    }

    // Header Preview is the same transport as the timeline: pause while it
    // plays, resume from the stopped playhead (or restart from 0 after the
    // end) when it does not, and open the place search when there is
    // nothing to play yet.
    function togglePreview() {
        if (!togglePlayback()) requestSearch();
    }

    let selection: TimelineSelection | undefined;
    if (selectedRoute) selection = { lane: 'route', id: selectedRoute.id };
    else if (activeTool === 'camera' && selectedStop) selection = { lane: 'camera', id: selectedStop.id };
    else if (activeTool === 'highlight' && story.highlight) selection = { lane: 'highlight', id: story.highlight.id };
    else if (activeTool === 'callout' && story.callout) selection = { lane: 'callout', id: story.callout.id };

    // Adds a searched place as the next stop and flies the map to it. Used by
    // the sidebar search and the start screen.
    function addPlace(place: PlaceResult, name?: string) {
        const [lng, lat] = place.geometry.coordinates;
        stopPlayback();
        destinationActions.add({ lng, lat, name, zoom: placeZoom[place.properties.type ?? ''] ?? 14 });
        const next = useStudioStore.getState();
        const added = next.destinations.length > destinations.length && next.destinations.at(-1);
        if (!added) return;
        camera.current?.focus(added, next.keyframes[added.id], true);
        sceneStrip.placeAdded(added.id);
    }

    // A loaded template opens on "Make it yours" in the places panel.
    function templateLoaded(id: string) {
        if (id === poipetTemplateId) setTracksExpanded(true);
        setActiveTool('place');
        setPanelsCollapsed(false);
    }

    // The start screen owns the search box while the project is empty, so the
    // sidebar does not show a second, identical one.
    const showStartScreen = hydrated && !templatePreview && !exporting && destinations.length === 0;

    // The last guide step previews first, then opens export once it has played.
    useEffect(() => { if (playing) setHasPlayed(true); }, [playing]);
    function finishStep() {
        if (!hasPlayed) {
            togglePreview();
            return;
        }
        setHasOpenedExport(true);
        setExportOpen(true);
    }
    const guide = !showStartScreen && !templatePreview && hydrated ? (
        <GuideStrip
            placesDone={destinations.length >= 2}
            styleDone={lookOpened}
            finishDone={hasOpenedExport}
            onPlaces={requestSearch}
            onStyle={() => selectTool('theme')}
            onFinish={finishStep}
        />
    ) : undefined;

    const inspector = (
        <>
            {makeItYours && <MakeItYoursPanel onSwapped={scenes.selectScene} />}
            {activeTool === 'place' && !showStartScreen && !makeItYours && (
                <PlaceSearch
                    key={searchRequest}
                    autoFocus={searchRequest > 0}
                    quickAdd
                    placeholder={sceneStrip.insertAt !== undefined
                        ? (sceneStrip.insertAt === 0 ? 'Add a place at the start' : `Add a place after scene ${sceneStrip.insertAt}`)
                        : destinations.length ? 'Add another place' : 'Find a place or coordinates'}
                    disabled={false}
                    getCenter={() => undefined}
                    onSelect={() => {}}
                    onAdd={addPlace}
                />
            )}
            {activeTool === 'place' && <DestinationsPanel destinations={destinations} actions={destinationActions} />}
            {activeTool === 'camera' && (
                <ScenesPanel
                    scenes={timeline.stops}
                    selectedId={scenes.scene?.destination.id}
                    thumbnails={scenes.thumbnails}
                    playing={playing}
                    viewChanged={scenes.viewChanged}
                    tripStyle={tripCameraStyle}
                    earthZoomOpening={earthZoomOpening}
                    onSelect={scenes.selectScene}
                    onUseView={scenes.keepView}
                    onReset={scenes.reset}
                    onPreview={scenes.preview}
                    onStay={scenes.stay}
                    onStayEnd={scenes.stayEnd}
                    onStayMotion={scenes.stayMotion}
                    onStyle={scenes.chooseStyle}
                    onEarthZoom={setEarthZoomOpening}
                    advanced={<AdvancedDrawer label="Advanced camera settings" hint="Numbers, speed, motion curves">
                <CameraPanel
                    showTripStyles={false}
                    destinations={destinations}
                    selected={selectedKeyframe}
                    earthZoomOpening={earthZoomOpening}
                    playing={playing}
                    playbackError={playbackError}
                    onSelect={scenes.selectScene}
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
                /></AdvancedDrawer>}
                />
            )}
            {activeTool === 'highlight' && <HighlightPanel {...story.highlightPanel} />}
            {activeTool === 'callout' && <CalloutPanel {...story.calloutPanel} />}
            {activeTool === 'titles' && <TitlesPanel />}
            {activeTool === 'music' && <MusicPanel status={music} hasNarration={!!narration} />}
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
            onTerrainError={failTerrain}
            onUserCameraMove={scenes.userMovedCamera}
            storyLayer={<StoryLayer frame={composition} timeline={timeline} time={time} playing={playing || exporting} logoEditable={activeTool === 'titles' && !playing && !exporting} />}
            story={exporting ? { ...story.canvas, previewId: undefined, draft: [], shape: undefined } : story.canvas}
        />
    );
    const startScreen = showStartScreen ? (
        <StartScreen
            onAddPlace={addPlace}
            onUseTemplate={(id) => {
                useStudioStore.getState().loadTemplate(id);
                templateLoaded(id);
            }}
            onTemplateLoaded={templateLoaded}
        />
    ) : undefined;
    function splitSelected(lane: 'camera' | 'route', id: string) {
        stopPlayback();
        const newId = splitBlock(lane, id, currentTime.current);
        if (!newId) return;
        if (lane === 'camera') setSelectedStopId(newId);
        else {
            const source = routes.find((route) => route.id === id);
            if (source) setSelectedRouteId(`${source.fromId}:${newId}`);
        }
    }

    // Remove the selected stop, as the Delete key does. Undo brings it back.
    // Only an explicit selection counts: the Camera panel shows the first stop
    // by default, and Delete must never remove a stop the user did not pick.
    function deleteSelectedStop() {
        const chosen = destinations.find(({ id }) => id === selectedStopId);
        if (!chosen) return;
        stopPlayback();
        destinationActions.remove(chosen.id);
        setSelectedStopId(undefined);
    }

    useStudioShortcuts({
        time: () => currentTime.current,
        total: () => timeline.total,
        onTogglePlay: togglePreview,
        onSeek: seekTo,
        onSplit: () => { if (selection && (selection.lane === 'camera' || selection.lane === 'route')) splitSelected(selection.lane, selection.id); },
        onDeleteStop: deleteSelectedStop,
        onShowShortcuts: () => setShortcutsOpen(true),
    });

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
            onSplit={splitSelected}
            strip={<SceneStrip timeline={timeline} time={time} playing={playing} selectedId={selectedStopId} {...sceneStrip.strip} />}
        />
    );

    return (
        <div data-appearance={appearance} lang={uiLanguage} className="mc-studio flex min-h-screen flex-col overflow-x-clip">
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
                onTemplateLoaded={templateLoaded}
                onExport={() => { setHasOpenedExport(true); setExportOpen(true); }}
                canExport={timeline.total > 0}
                playing={playing}
                canPreview={timeline.total > 0}
                onPreview={togglePreview}
                onShowShortcuts={() => setShortcutsOpen(true)}
                onShowTool={(tool) => { setPanelsCollapsed(false); selectTool(tool); }}
            />
            <StudioShell tool={activeTool} stopCount={destinations.length} collapsed={panelsCollapsed} tracksExpanded={tracksExpanded}
                onCollapse={() => setPanelsCollapsed((collapsed) => !collapsed)}
                onTool={selectTool} onBack={backToItinerary} onSearch={requestSearch} inspector={inspector} canvas={canvas} timeline={timelineEditor}
                overlay={<>{startScreen}{guide}{activeTool === 'camera' && destinations.length > 0 && !exporting && !panelsCollapsed && (
                    <SceneCameraOverlay camera={camera} sceneName={scenes.scene?.destination.name} changed={scenes.viewChanged}
                        disabled={playing} onUpdate={scenes.keepView} onRevert={scenes.revert} />
                )}</>} />
            {shortcutsOpen ? <ShortcutsDialog onClose={() => setShortcutsOpen(false)} /> : null}
            {exportOpen ? (
                <ExportDialog
                    trip={trip}
                    timeline={timeline}
                    cameraRef={camera}
                    aspect={aspect}
                    onAspectChange={changeAspect}
                    composition={composition}
                    title={title}
                    narrationFilename={audio.getAudioBlob() ? narration?.filename : undefined}
                    getNarrationBlob={() => audio.getAudioBlob()}
                    musicDucks={music.ducks}
                    onExportingChange={(running) => {
                        if (running) {
                            camera.current?.stop();
                            story.clearPreview();
                        }
                        setExporting(running);
                    }}
                    onTimeChange={setExportTime}
                    onClose={() => setExportOpen(false)}
                />
            ) : null}
        </div>
    );
}
