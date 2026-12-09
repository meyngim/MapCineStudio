import { useState } from 'react';
import type { ComponentProps } from 'react';
import type CalloutPanel from '@/components/mapcine/studio/CalloutPanel';
import type FlowArrowPanel from '@/components/mapcine/studio/FlowArrowPanel';
import type HighlightPanel from '@/components/mapcine/studio/HighlightPanel';
import { highlightModes } from '@/components/mapcine/studio/HighlightPanel';
import type { HighlightMode, PinDraft } from '@/components/mapcine/studio/HighlightPanel';
import type StudioCanvas from '@/components/mapcine/studio/StudioCanvas';
import type { StudioToolId } from '@/components/mapcine/studio/StudioToolbar';
import type { StoryLane } from '@/components/mapcine/studio/StudioTimeline';
import { areaKm2, circlePolygon, findAdminArea, shapePolygon } from '@/data/boundaries';
import type { AdminMode } from '@/data/boundaries';
import type { Coordinate } from '@/data/routes';
import { linksRoute, visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import { useStudioStore } from '@/stores/studio-store';
import type { AreaPolygon, DestinationDraft, Highlight, OverlayTiming, RouteSegment } from '@/types/project';

const emptyDraft: Coordinate[] = [];
const adminModes = { country: 'Country', province: 'Province', district: 'District' } satisfies Record<string, AdminMode>;
const defaultPin: PinDraft = { type: 'place', label: '', color: '#14b8a6' };

type StoryToolsOptions = {
    timeline: Timeline;
    tool: StudioToolId;
    time: number;
    playing: boolean;
    stopId?: string;
    selectedRoute?: RouteSegment;
    onStopSelect: (id: string) => void;
    onSeek: (time: number) => void;
    onPause: () => void;
};

export function useStoryTools({ timeline, tool, time, playing, stopId, selectedRoute, onStopSelect, onSeek, onPause }: StoryToolsOptions) {
    // The trip lives in the store now; this hook reads it directly instead
    // of taking it as a prop.
    const destinations = useStudioStore((state) => state.destinations);
    const highlights = useStudioStore((state) => state.highlights);
    const callouts = useStudioStore((state) => state.callouts);
    const flowArrows = useStudioStore((state) => state.flowArrows);
    const customPins = useStudioStore((state) => state.customPins);
    const addDestination = useStudioStore((state) => state.addDestination);
    const addCallout = useStudioStore((state) => state.addCallout);
    const highlightActions = useStudioStore((state) => state.highlightActions);
    const calloutActions = useStudioStore((state) => state.calloutActions);
    const flowArrowActions = useStudioStore((state) => state.flowArrowActions);
    const customPinActions = useStudioStore((state) => state.customPinActions);

    const [mode, setMode] = useState<HighlightMode>('idle');
    const [draft, setDraft] = useState<Coordinate[]>(emptyDraft);
    const [pinDraft, setPinDraft] = useState(defaultPin);
    const [highlightId, setHighlightId] = useState<string>();
    const [calloutId, setCalloutId] = useState<string>();
    const [previewId, setPreviewId] = useState<string>();
    const [locate, setLocate] = useState<{ area: AreaPolygon }>();
    const highlight = highlights.find(({ id }) => id === highlightId);
    const callout = callouts.find(({ id }) => id === calloutId);
    const arrow = selectedRoute && flowArrows.find((item) => linksRoute(item, selectedRoute));
    const arrowEndpointsReversed = !!arrow && arrow.fromId !== selectedRoute?.fromId;

    function clearPreview() {
        setPreviewId(undefined);
    }

    function closeTool() {
        setDraft(emptyDraft);
        setMode('idle');
        setHighlightId(undefined);
        setCalloutId(undefined);
        clearPreview();
    }

    function chooseHighlight(id: string, focus: boolean) {
        const block = timeline.highlights.find(({ item }) => item.id === id);
        if (!block) return;
        onPause();
        setHighlightId(id);
        setMode('idle');
        setDraft(emptyDraft);
        if (!visibleAt(block, time) && block.start < timeline.total && block.start < block.end) onSeek(block.start);
        setPreviewId(block.start >= timeline.total || block.start === block.end ? id : undefined);
        if (focus) setLocate({ area: block.item.geojson });
    }

    function chooseCallout(id: string) {
        const block = timeline.callouts.find(({ item }) => item.id === id);
        if (!block) return;
        onPause();
        setCalloutId(id);
        onStopSelect(block.item.destinationId);
        if (!visibleAt(block, time) && block.start < timeline.total && block.start < block.end) onSeek(block.start);
        setPreviewId(block.start >= timeline.total || block.start === block.end ? id : undefined);
    }

    function createHighlight(source: Highlight['source'], name: string, geojson: AreaPolygon, circle?: { center: Coordinate; radiusKm: number }) {
        const total = timeline.total;
        const startSeconds = time < total ? time : 0;
        const endSeconds = total || 3;
        const id = highlightActions.add((id) => ({
            id, name, source, geojson, startSeconds, endSeconds, ...circle,
            fillColor: '#14b8a6', fillOpacity: 0.36, borderColor: '#5eead4', borderWidth: 2,
        }));
        setHighlightId(id);
        setMode('idle');
        setPreviewId(time < endSeconds ? undefined : id);
    }

    function createCallout(destinationId: string) {
        onPause();
        const id = addCallout(destinationId);
        setCalloutId(id);
        onStopSelect(destinationId);
        const hold = timeline.stops.find(({ destination }) => destination.id === destinationId)?.hold;
        if (hold && hold.start < hold.end) onSeek(hold.start);
        else setPreviewId(id);
    }

    function finishShape() {
        if (draft.length < 3) return;
        const polygon = shapePolygon(draft);
        if (areaKm2(polygon) <= 0.000001) return;
        createHighlight('shape', 'Custom shape', polygon);
        setDraft(emptyDraft);
    }

    function clickMap({ lng, lat, zoom }: DestinationDraft, signal: AbortSignal) {
        if ((tool === 'highlight' && mode === 'idle') || (tool === 'callout' && callout)) return;
        onPause();
        if (tool === 'callout') {
            createCallout(addDestination({ lng, lat, zoom }));
            return;
        }

        const center: Coordinate = [lng, lat];
        if (mode === 'pin') {
            customPinActions.add((id) => ({ id, lng, lat, ...pinDraft, label: pinDraft.label.trim() }));
        } else if (mode === 'circle') {
            const radiusKm = 100;
            createHighlight('circle', 'Circle', circlePolygon(center, radiusKm), { center, radiusKm });
        } else if (mode === 'shape') {
            setDraft((points) => {
                const previous = points.at(-1);
                return previous && Math.hypot(lng - previous[0], lat - previous[1]) < 1e-7 ? points : [...points, center];
            });
        } else if (mode !== 'idle') {
            return findAdminArea(center, adminModes[mode], signal).then((boundary) => {
                if (signal.aborted) return;
                if (!boundary) return `No ${mode} found at that point.`;
                createHighlight(mode, boundary.properties.shapeName, boundary);
            });
        }
    }

    function moveVertex(id: string, index: number, point: Coordinate) {
        if (!highlight || highlight.id !== id || highlight.geojson.geometry.type !== 'Polygon') return;
        const ring = highlight.geojson.geometry.coordinates[0].slice(0, -1) as Coordinate[];
        ring[index] = point;
        highlightActions.change(id, { geojson: shapePolygon(ring) });
    }

    const highlightPanel: ComponentProps<typeof HighlightPanel> = {
        mode, highlights, selected: highlight, vertices: draft.length,
        pins: customPins, pinDraft, onPinDraft: setPinDraft,
        onModeChange(next) {
            setMode(next);
            setHighlightId(undefined);
            setDraft(emptyDraft);
            clearPreview();
        },
        onBack() {
            setHighlightId(undefined);
            setMode('idle');
            setDraft(emptyDraft);
            clearPreview();
        },
        onSelect: (id) => chooseHighlight(id, true),
        onRemove: highlightActions.remove,
        onChange(changes) {
            if (!highlight) return;
            const { radiusKm } = changes;
            if (radiusKm !== undefined && highlight.center) {
                highlightActions.change(highlight.id, { ...changes, geojson: circlePolygon(highlight.center, radiusKm) });
            } else {
                highlightActions.change(highlight.id, changes);
            }
        },
        onFinish: finishShape,
        onCancel: () => setDraft(emptyDraft),
        onRemovePin: customPinActions.remove,
    };

    const calloutPanel: ComponentProps<typeof CalloutPanel> = {
        destinations, destinationId: stopId, callouts, selected: callout,
        onDestination: onStopSelect,
        onAdd: () => { if (stopId) createCallout(stopId); },
        onSelect: chooseCallout,
        onChange: (changes) => { if (callout) calloutActions.change(callout.id, changes); },
        onRemove: calloutActions.remove,
        onBack() { setCalloutId(undefined); clearPreview(); },
    };

    const flowArrowPanel: ComponentProps<typeof FlowArrowPanel> = {
        arrow: arrowEndpointsReversed && arrow
            ? { ...arrow, direction: arrow.direction === 'forward' ? 'reverse' : 'forward' }
            : arrow,
        onAdd() {
            if (!selectedRoute || arrow) return;
            const { fromId, toId } = selectedRoute;
            flowArrowActions.add((id) => ({ id, fromId, toId, color: '#22d3ee', speed: 1, count: 3, direction: 'forward', pulse: false }));
            const flight = timeline.stops.find(({ route }) => route?.route.id === selectedRoute.id)?.flight;
            if (flight && !visibleAt(flight, time)) onSeek((flight.start + flight.end) / 2);
        },
        onRemove: () => { if (arrow) flowArrowActions.remove(arrow.id); },
        onChange(changes) {
            if (!arrow) return;
            const direction = arrowEndpointsReversed && changes.direction
                ? (changes.direction === 'forward' ? 'reverse' : 'forward') : changes.direction;
            flowArrowActions.change(arrow.id, direction ? { ...changes, direction } : changes);
        },
    };

    const interaction = tool === 'highlight' ? {
        key: mode,
        drawing: mode === 'shape',
        hint: mode === 'idle' ? (highlight ? 'Editing a highlight.' : 'Choose an area type or add a pin from the sidebar.')
            : mode === 'shape' ? 'Click or tap to draw points. Double-click, press Enter, or choose Finish shape.'
            : mode === 'pin' ? 'Click or tap to place a custom pin.'
                : mode === 'circle' ? 'Click or tap to set the circle center.'
                    : `Click or tap a ${highlightModes[mode].toLowerCase()} to highlight it.`,
    } : tool === 'callout' ? { key: callout ? 'callout-edit' : 'callout', hint: callout ? 'Editing a callout.' : 'Click or tap the map to place a callout at a new stop.' } : undefined;

    const canvas: ComponentProps<typeof StudioCanvas>['story'] = {
        highlights: timeline.highlights, callouts: timeline.callouts, arrows: timeline.arrows, pins: customPins,
        draft: tool === 'highlight' && !playing ? draft : emptyDraft,
        shape: tool === 'highlight' && !playing && !draft.length && mode !== 'pin' && highlight?.source === 'shape' ? highlight : undefined,
        previewId: playing ? undefined : previewId,
        locate, interaction, onClick: clickMap, onFinish: finishShape, onCancel: () => setDraft(emptyDraft), onVertex: moveVertex,
    };

    function select(lane: StoryLane, id: string) {
        if (lane === 'highlight') chooseHighlight(id, false);
        else chooseCallout(id);
    }

    function changeTiming(lane: StoryLane, id: string, timing: OverlayTiming) {
        if (lane === 'highlight') highlightActions.change(id, timing);
        else calloutActions.change(id, timing);
    }

    return { highlight, callout, highlightPanel, calloutPanel, flowArrowPanel, canvas, clearPreview, closeTool, select, changeTiming };
}
