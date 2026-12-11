import { ChevronDown, ChevronUp, Compass, MapPin, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { AttributionControl, LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl';
import type { GeoJSONSource, MapLibreEvent, MapMouseEvent } from 'maplibre-gl';
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { fitComposition } from '@/data/video-frame';
import { findAdminArea } from '@/data/boundaries';
import { cameraLimits } from '@/data/camera-presets';
import { aspectRatios, formatCoordinates, initialCamera, placeZoom } from '@/data/map';
import type { PlaceResult, SelectionMode } from '@/data/map';
import { createThemeRenderer, loadCanvasStyle, terrainSource } from '@/data/map-theme-style';
import { lineDashes, lineStyles } from '@/data/routes';
import type { Coordinate, RoutePreview } from '@/data/routes';
import type { Timeline } from '@/data/timeline';
import type { BuiltInTheme, LabelLanguage, ThemeLayers } from '@/data/themes';
import { useCameraPlayback, userCameraEvent } from '@/hooks/use-camera-playback';
import type { CameraView } from '@/data/scene-view';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { useStoryLayers } from '@/hooks/use-story-layers';
import type { AreaPolygon, CustomPin, Destination, DestinationActions, DestinationDraft, Highlight } from '@/types/project';
import FloatingCanvasToolbar from './FloatingCanvasToolbar';
import StoryMarkers from './StoryMarkers';

// The labels say what a beginner sees; the tooltip keeps the camera term.
const cameraControls = [
    { label: 'Closer', tip: 'Closer (zoom in)', icon: Plus, apply: (map: MapLibreMap) => map.zoomIn(undefined, userCameraEvent) },
    { label: 'Farther', tip: 'Farther (zoom out)', icon: Minus, apply: (map: MapLibreMap) => map.zoomOut(undefined, userCameraEvent) },
    { label: 'More angle', tip: 'More angle (tilt up)', icon: ChevronUp, apply: (map: MapLibreMap) => map.easeTo({ pitch: map.getPitch() + 15 }, userCameraEvent) },
    { label: 'Less angle', tip: 'Less angle (tilt down)', icon: ChevronDown, apply: (map: MapLibreMap) => map.easeTo({ pitch: map.getPitch() - 15 }, userCameraEvent) },
    { label: 'Rotate left', tip: 'Rotate left (bearing)', icon: RotateCcw, apply: (map: MapLibreMap) => map.rotateTo(map.getBearing() - 30, undefined, userCameraEvent) },
    { label: 'Rotate right', tip: 'Rotate right (bearing)', icon: RotateCw, apply: (map: MapLibreMap) => map.rotateTo(map.getBearing() + 30, undefined, userCameraEvent) },
    { label: 'Flat and north up', tip: 'Flat and north up (reset tilt and bearing)', icon: Compass, apply: (map: MapLibreMap) => map.resetNorthPitch(undefined, userCameraEvent) },
];

const routeSource = 'mapcine-routes';
const routeLayers = lineStyles.map((style) => `${routeSource}-${style.toLowerCase()}`);

type StudioCanvasProps = {
    destinations: Destination[];
    destinationActions: DestinationActions;
    routePreview: RoutePreview;
    mode: SelectionMode;
    onModeChange: (mode: SelectionMode) => void;
    onRouteSelect: (id: string) => void;
    cameraRef: RefObject<StudioCameraHandle | null>;
    playing: boolean;
    time: number;
    // The aspect ratio lives on the page (export needs the same shape).
    aspect: (typeof aspectRatios)[number];
    onAspectChange: (aspect: (typeof aspectRatios)[number]) => void;
    frame: { width: number; height: number };
    theme: BuiltInTheme;
    themeOptions: BuiltInTheme[];
    themeLayers: ThemeLayers;
    labelLanguage: LabelLanguage;
    onThemeChange: (id: string) => void;
    onTerrainError: () => void;
    // The user dragged, scrolled, used the keyboard, or pressed a navigator
    // button. Moves the studio makes itself (playback, fly to a scene) are not reported.
    onUserCameraMove?: (view: CameraView) => void;
    // Title cards, captions, logo and transitions, drawn over the map (V4).
    storyLayer?: ReactNode;
    story: {
        highlights: Timeline['highlights'];
        callouts: Timeline['callouts'];
        arrows: Timeline['arrows'];
        pins: CustomPin[];
        draft: Coordinate[];
        shape?: Highlight;
        previewId?: string;
        locate?: { area: AreaPolygon };
        interaction?: { key: string; hint: string; drawing?: boolean };
        onClick: (point: DestinationDraft, signal: AbortSignal) => string | void | Promise<string | void>;
        onFinish: () => void;
        onCancel: () => void;
        onVertex: (id: string, index: number, point: Coordinate) => void;
    };
};

export default function StudioCanvas({
    destinations, destinationActions, routePreview, mode, onModeChange, onRouteSelect, cameraRef, playing, time, story,
    theme, themeOptions, themeLayers, labelLanguage, onThemeChange, onTerrainError, aspect, onAspectChange, frame, onUserCameraMove, storyLayer,
}: StudioCanvasProps) {
    const [ready, setReady] = useState(false);
    const [pickingStops, setPickingStops] = useState(false);
    const [holdingShortcut, setHoldingShortcut] = useState(false);
    const canPickStops = ready && !playing && !story.interaction;
    const isPicking = canPickStops && (pickingStops || holdingShortcut);
    const credits = useRef<HTMLDivElement>(null);
    const [mapError, setMapError] = useState('');
    const [pinElements, setPinElements] = useState<Record<string, HTMLElement>>({});
    const [areaStatus, setAreaStatus] = useState('');
    const picture = useRef<HTMLDivElement>(null);
    const container = useRef<HTMLDivElement>(null);
    const map = useRef<MapLibreMap | null>(null);
    const renderTheme = useRef<ReturnType<typeof createThemeRenderer> | null>(null);
    const markers = useRef(new Map<string, Marker>());
    const areaRequest = useRef<AbortController | null>(null);
    useCameraPlayback(map, cameraRef);

    useEffect(() => {
        const clear = () => setHoldingShortcut(false);
        function onKeyDown(event: KeyboardEvent) {
            if (event.key !== 'Alt' || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
            setHoldingShortcut(true);
        }
        function onKeyUp(event: KeyboardEvent) {
            if (event.key === 'Alt' || !event.altKey) clear();
        }
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', clear);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            window.removeEventListener('blur', clear);
        };
    }, []);

    function addMapStop(point: DestinationDraft) {
        destinationActions.add(point);
        setAreaStatus(`Place ${destinations.length + 1} added.`);
    }

    const handleMapClick = useEffectEvent(async ({ lngLat, point, target, originalEvent }: MapMouseEvent) => {
        if (playing) return;
        const { lng, lat } = lngLat.wrap();
        areaRequest.current?.abort();
        if (story.interaction) {
            if (story.interaction.drawing) {
                target.getCanvas().focus({ preventScroll: true });
                if (originalEvent.detail > 1) return;
            }
            const controller = new AbortController();
            areaRequest.current = controller;
            try {
                const result = story.onClick({ lng, lat, zoom: target.getZoom() }, controller.signal);
                if (result instanceof Promise) setAreaStatus('Finding area…');
                const status = await result;
                if (!controller.signal.aborted) setAreaStatus(status ?? '');
            } catch {
                if (!controller.signal.aborted) setAreaStatus('Area lookup unavailable · Try another point.');
            }
            return;
        }

        if (pickingStops || originalEvent.altKey) {
            if (originalEvent.detail <= 1) addMapStop({ lng, lat, zoom: target.getZoom() });
            return;
        }

        const layers = routeLayers.filter((layer) => target.getLayer(layer));
        const hit = layers.length && target.queryRenderedFeatures(
            [[point.x - 5, point.y - 5], [point.x + 5, point.y + 5]],
            { layers },
        )[0];
        if (hit && typeof hit.properties.routeId === 'string') {
            onRouteSelect(hit.properties.routeId);
            return;
        }

        if (mode === 'Pin') return;

        const coordinates = formatCoordinates(lng, lat);
        const controller = new AbortController();
        areaRequest.current = controller;
        setAreaStatus(`Finding ${mode.toLowerCase()}…`);

        try {
            const boundary = await findAdminArea([lng, lat], mode, controller.signal);
            const name = boundary?.properties.shapeName;
            if (!controller.signal.aborted) {
                setAreaStatus(name ? `${mode}: ${name}` : `No ${mode.toLowerCase()} found · ${coordinates}`);
            }
        } catch {
            if (!controller.signal.aborted) setAreaStatus(`Area lookup unavailable · ${coordinates}`);
        }
    });

    const finishDrawing = useEffectEvent(() => {
        if (story.interaction?.drawing) story.onFinish();
    });

    const addRouteLayers = useEffectEvent((instance: MapLibreMap) => {
        instance.addSource(routeSource, { type: 'geojson', data: routePreview });

        lineStyles.forEach((style, index) => {
            const dashArray = lineDashes[style];
            instance.addLayer({
                id: routeLayers[index],
                type: 'line',
                source: routeSource,
                filter: ['==', ['get', 'lineStyle'], style],
                layout: { 'line-join': 'round', 'line-cap': style === 'Dashed' ? 'butt' : 'round' },
                paint: {
                    'line-color': ['get', 'lineColor'],
                    'line-width': ['get', 'lineWidth'],
                    ...(dashArray && { 'line-dasharray': dashArray }),
                },
            });
        });
    });

    const applyInitialTheme = useEffectEvent((instance: MapLibreMap) => {
        renderTheme.current = createThemeRenderer(instance);
        renderTheme.current(theme, themeLayers, labelLanguage);
    });

    const terrainFailed = useEffectEvent(onTerrainError);
    const cameraMovedByUser = useEffectEvent((instance: MapLibreMap) => {
        const { lng, lat } = instance.getCenter();
        onUserCameraMove?.({ center: [lng, lat], zoom: instance.getZoom(), pitch: instance.getPitch(), bearing: instance.getBearing() });
    });
    useLayoutEffect(() => {
        renderTheme.current?.(theme, themeLayers, labelLanguage);
    }, [theme, themeLayers, labelLanguage]);

    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const controller = new AbortController();
        const activeMarkers = markers.current;
        let instance: MapLibreMap | undefined;
        let attribution: AttributionControl | undefined;

        void loadCanvasStyle(controller.signal).then((style) => {
            if (controller.signal.aborted) return;
            // Vite relocates the worker and may serve it from a separate dev origin.
            setWorkerUrl(new URL(mapWorkerUrl, import.meta.url).href);
            const loadedMap = new MapLibreMap({
                ...initialCamera,
                maxPitch: cameraLimits.tilt.max,
                container: element,
                style,
                attributionControl: false,
                // Only an intentional change of video format alters the map's logical size.
                trackResize: false,
                dragRotate: true,
                touchPitch: true,
                // Export draws this canvas into a recording canvas, which
                // only sees real pixels when the drawing buffer is kept.
                // (MapLibre takes it as a WebGL context attribute, not a top-level option.)
                canvasContextAttributes: { preserveDrawingBuffer: true },
                // Every deliberate tap can drop a pin; mobile zoom uses pinch.
                doubleClickZoom: false,
            });
            instance = loadedMap;
            map.current = loadedMap;
            if (credits.current) {
                attribution = new AttributionControl({ compact: false });
                credits.current.appendChild(attribution.onAdd(loadedMap));
            }
            loadedMap.on('style.load', () => {
                applyInitialTheme(loadedMap);
                addRouteLayers(loadedMap);
                setReady(true);
                setMapError('');
            });
            loadedMap.on('error', (event) => {
                if ('sourceId' in event && event.sourceId === terrainSource && loadedMap.getTerrain()) {
                    loadedMap.setTerrain(null);
                    terrainFailed();
                } else if (!loadedMap.getStyle()?.layers?.length) {
                    setMapError('The map pictures could not load. Check your internet connection, then reload the page. Your work is saved.');
                }
            });
            loadedMap.on('moveend', (event: MapLibreEvent & { userCamera?: boolean }) => {
                if (event.originalEvent || event.userCamera) cameraMovedByUser(loadedMap);
            });
            loadedMap.on('click', (event) => { void handleMapClick(event); });
            loadedMap.on('dblclick', () => finishDrawing());
        }).catch(() => {
            if (!controller.signal.aborted) setMapError('The map could not start. Check your internet connection, or try Chrome, Edge, Firefox, or Safari. Your work is saved.');
        });

        return () => {
            controller.abort();
            attribution?.onRemove();
            areaRequest.current?.abort();
            for (const marker of activeMarkers.values()) marker.remove();
            activeMarkers.clear();
            renderTheme.current = null;
            instance?.remove();
            map.current = null;
        };
    }, []);

    useStoryLayers(map, { ...story, destinations, time, playing });

    const interactionKey = story.interaction?.key;
    useEffect(() => {
        areaRequest.current?.abort();
        setAreaStatus('');
    }, [interactionKey, mode]);

    useEffect(() => {
        if (!story.locate || !map.current) return;
        const { geometry } = story.locate.area;
        const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
        const first = polygons[0]?.[0]?.[0];
        if (!first) return;
        const bounds = new LngLatBounds();
        for (const [outer] of polygons) {
            for (const [lng, lat] of outer) {
                bounds.extend([lng + 360 * Math.round((first[0] - lng) / 360), lat]);
            }
        }
        if (!bounds.isEmpty()) map.current.fitBounds(bounds, { padding: 32, maxZoom: 12, duration: 450 });
    }, [story.locate]);

    useEffect(() => {
        const source = map.current?.getSource<GeoJSONSource>(routeSource);
        source?.setData(routePreview);
    }, [routePreview]);

    useEffect(() => {
        const instance = map.current;
        if (!instance) return;

        const ids = new Set(destinations.map(({ id }) => id));
        for (const [id, marker] of markers.current) {
            if (ids.has(id)) continue;
            marker.remove();
            markers.current.delete(id);
        }

        const elements: Record<string, HTMLElement> = {};
        for (const destination of destinations) {
            const { id, lng, lat } = destination;
            let marker = markers.current.get(id);
            if (!marker) {
                const element = document.createElement('div');
                element.className = 'mc-itinerary-marker pointer-events-none drop-shadow-md';
                element.setAttribute('aria-hidden', 'true');
                marker = new Marker({ element, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(instance);
                markers.current.set(id, marker);
            }
            elements[id] = marker.getElement();
        }
        setPinElements(elements);
    }, [destinations, ready]);

    function flyToPlace({ geometry, properties }: PlaceResult) {
        map.current?.flyTo({
            center: geometry.coordinates,
            zoom: placeZoom[properties.type ?? ''] ?? 14,
            duration: 1300,
        });
    }

    function addSearchResult(place: PlaceResult, name?: string) {
        const [lng, lat] = place.geometry.coordinates;
        destinationActions.add({ lng, lat, name, zoom: placeZoom[place.properties.type ?? ''] ?? 14 });

        if (!destinations.length) {
            flyToPlace(place);
            return;
        }

        const bounds = new LngLatBounds([lng, lat], [lng, lat]);
        for (const stop of destinations) {
            const nearestLng = stop.lng + 360 * Math.round((lng - stop.lng) / 360);
            bounds.extend([nearestLng, stop.lat]);
        }
        map.current?.fitBounds(bounds, { padding: 34, maxZoom: 13, duration: 1300 });
    }

    // Scale the entire composition, including labels and markers. Using the
    // visible box as the map viewport would change the crop at the same zoom.
    const { width, height } = frame;
    useLayoutEffect(() => {
        const element = picture.current;
        if (!element) return;
        const fit = () => {
            const scale = fitComposition({ width, height }, element.getBoundingClientRect());
            element.style.setProperty('--mc-preview-scale', String(scale));
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(element);
        map.current?.resize();
        return () => observer.disconnect();
    }, [width, height]);

    const ratio = aspect.width / aspect.height;

    return (
        <section className="mc-canvas-section relative min-w-0" aria-label="Map canvas" onKeyDown={(event) => {
            const instance = map.current;
            if (event.key === 'Escape' && pickingStops && !story.interaction) setPickingStops(false);
            if (!instance || event.target !== instance.getCanvas()) return;
            if (story.interaction?.drawing) {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    story.onFinish();
                }
                if (event.key === 'Escape') story.onCancel();
            } else if (event.key === 'Enter' && isPicking) {
                event.preventDefault();
                const { lng, lat } = instance.getCenter().wrap();
                addMapStop({ lng, lat, zoom: instance.getZoom() });
            }
        }}>
            <div className="mc-controls-row">
                <div className="mc-floating">
                    <FloatingCanvasToolbar
                        ready={ready}
                        theme={theme}
                        themeOptions={themeOptions}
                        onThemeChange={onThemeChange}
                        mode={mode}
                        onModeChange={(next) => { onModeChange(next); setPickingStops(next === 'Pin'); }}
                        hideMode={!!story.interaction}
                        aspect={aspect}
                        onAspectChange={onAspectChange}
                        onSearchSelect={flyToPlace}
                        onSearchAdd={addSearchResult}
                        getSearchCenter={() => map.current?.getCenter().wrap()}
                    />
                </div>
                <button
                    type="button"
                    className="mc-pick-stops"
                    aria-pressed={pickingStops && canPickStops}
                    title="Click to toggle, or hold Alt (Option) and click the map"
                    disabled={!canPickStops}
                    onClick={() => { setAreaStatus(''); setPickingStops((current) => !current); }}
                >
                    <MapPin size={16} aria-hidden="true" />
                    <span>{isPicking ? `Pick place ${destinations.length + 1}` : 'Pick places'}</span>
                </button>
                <div className="mc-navigator" role="group" aria-label="Map navigator">
                        {cameraControls.map(({ label, tip, icon: Icon, apply }) => (
                            <button key={label} type="button" aria-label={label} data-tooltip={tip}
                                disabled={!ready} onClick={() => { if (map.current) apply(map.current); }}>
                                <Icon size={17} aria-hidden="true" />
                            </button>
                        ))}
                </div>
            </div>
            <div className="mc-map-frame rounded-2xl text-white">
                <div className="mc-map-mat flex justify-center">
                    {/* The height cap keeps the timeline's PlayBar, ruler, and first
                        lane visible at 1280×720 without scrolling the page. */}
                    <div
                        ref={picture}
                        className="mc-map-picture relative isolate overflow-hidden rounded-lg bg-[#182c24] ring-1 ring-white/15"
                        style={{ aspectRatio: ratio, "--mc-ratio": ratio } as CSSProperties}
                    >
                        <div ref={container} className="mc-pick-surface mc-video-composition" style={{ width, height }} data-picking={isPicking} />
                        {storyLayer}
                        {(mapError || !ready) && (
                            <p role="status" className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 text-center text-sm text-slate-200">
                                {mapError || 'Loading map…'}
                            </p>
                        )}
                    </div>
                </div>

                <div className="mc-map-credits maplibregl-ctrl-bottom-right" ref={credits} />
                {destinations.map(({ id, name }, index) => pinElements[id] && createPortal(
                    <span className="relative block text-teal-700" title={name}>
                        <MapPin size={34} fill="#99f6e4" strokeWidth={1.7} />
                        <span className="absolute inset-x-0 top-[4px] text-center text-xs font-bold tabular-nums text-[#0D1512]">{index + 1}</span>
                    </span>, pinElements[id], id,
                ))}
                <StoryMarkers map={map} pins={story.pins} callouts={story.callouts} destinations={destinations} draft={story.draft}
                    shape={story.shape} previewId={story.previewId} time={time} onVertex={story.onVertex} />
                <div data-active={Boolean(story.interaction || areaStatus || mode !== 'Pin' || isPicking)} className="mc-map-footer flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <p>{story.interaction?.hint ?? (isPicking
                        ? `Drag to pan · Click or tap to add place ${destinations.length + 1}`
                        : mode === 'Pin' ? 'Drag to pan · Hold Alt (Option) and click to add a place'
                        : `Click or tap to select a ${mode.toLowerCase()}`)}</p>
                    <p role="status">
                        {areaStatus || `${destinations.length} ${destinations.length === 1 ? 'place' : 'places'}`}
                    </p>
                    {mode !== 'Pin' && <a className="underline" href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">Boundaries by geoBoundaries</a>}
                </div>
            </div>
        </section>
    );
}
