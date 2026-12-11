import { Flag, ListTree, Scissors, Upload, Video } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { holdMotions } from '@/data/hold-motion';
import { nearestMarker, sceneEdges, snapTo, trimBlock } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import type { TripCameraStyle } from '@/data/trip-pacing';
import { narrationAccept, narrationLimitMB } from '@/hooks/use-narration';
import type { useNarration } from '@/hooks/use-narration';
import { useUiText } from '@/stores/editor-preferences';
import type { NarrationMetadata, OverlayTiming } from '@/types/project';
import NarrationTrack from './NarrationTrack';
import PlayBar from './PlayBar';
import TimelineTrack, { canSplit } from './TimelineTrack';
import type { EditorBlock } from './TimelineTrack';

type TripLane = 'camera' | 'route';
export type StoryLane = 'highlight' | 'callout';
export type TimelineSelection = { lane: TripLane | StoryLane; id: string };

type StudioTimelineProps = {
    timeline: Timeline;
    tripCameraStyle?: TripCameraStyle;
    tracksExpanded: boolean;
    onToggleTracks: () => void;
    time: number;
    playing: boolean;
    selection?: TimelineSelection;
    narration?: NarrationMetadata;
    audio: ReturnType<typeof useNarration>;
    onSelect: (lane: TimelineSelection['lane'], id: string) => void;
    onPlay: () => void;
    onPause: () => void;
    onSeek: (time: number) => void;
    onReorder: (id: string, index: number, markerTime?: number) => void;
    onTrim: (lane: TripLane, id: string, duration: number) => void;
    onSplit: (lane: TripLane, id: string) => void;
    onStoryTiming: (lane: StoryLane, id: string, timing: OverlayTiming) => void;
    // The scene storyboard shown while the track timeline is closed (V3).
    strip?: ReactNode;
};

const rulerHeight = 27;
const laneNames = ['Camera', 'Route', 'Highlight', 'Text', 'Narration'];

function seconds(value: number) {
    return `${Number(value.toFixed(2))}s`;
}

function stackBlocks(blocks: EditorBlock[], minimumLength: number) {
    const ends: number[] = [];
    return blocks.sort((a, b) => a.start - b.start).map((block) => {
        const free = ends.findIndex((end) => end <= block.start);
        const row = free < 0 ? ends.length : free;
        ends[row] = Math.max(block.end, block.start + minimumLength);
        return { ...block, row };
    });
}

export default function StudioTimeline({
    timeline, tripCameraStyle, tracksExpanded, onToggleTracks, time, playing, selection, narration, audio, onSelect, onPlay, onPause, onSeek, onReorder, onTrim, onSplit, onStoryTiming, strip,
}: StudioTimelineProps) {
    const t = useUiText();
    const { stops, total } = timeline;
    const cameraStyleBadge = tripCameraStyle && <span className="mc-timeline-camera-style">
        <Video size={13} aria-hidden="true" /> Camera: {tripCameraStyle.name}{tripCameraStyle.customizedStops.length > 0 ? ' · Customized' : ''}
    </span>;
    const { cameraBlocks, routeBlocks } = useMemo(() => {
        const cameraBlocks: EditorBlock[] = [];
        const routeBlocks: EditorBlock[] = [];
        const names = new Map(stops.map(({ destination }) => [destination.id, destination.name]));

        stops.forEach(({ destination, start, end, hold, route }, stopIndex) => {
            const motion = hold.motion !== 'none' && hold.end > hold.start ? holdMotions.find(({ id }) => id === hold.motion)?.name : undefined;
            cameraBlocks.push({
                id: destination.id, stopIndex, name: destination.name,
                detail: `Flight ${seconds(hold.start - start)} · Hold ${seconds(end - hold.start)}${motion ? ` · ${motion}` : ''}`,
                start, end, holdStart: hold.start, splitStart: hold.start,
            });
            if (route) {
                const { id, fromId, kind, travelMode } = route.route;
                routeBlocks.push({
                    id, stopIndex, name: `${names.get(fromId)} → ${destination.name}`,
                    detail: `${kind === 'Move' ? 'Move' : travelMode} · ${seconds(route.end - route.start)}`,
                    start: route.start, end: route.end, splitStart: route.start,
                });
            }
        });
        return { cameraBlocks, routeBlocks };
    }, [stops]);
    const markers = narration?.markers ?? [];
    const span = Math.max(5, total, narration?.duration ?? 0, ...markers.map((marker) => marker.time),
        ...timeline.highlights.map(({ end }) => end), ...timeline.callouts.map(({ end }) => end));
    const tracks = useRef<HTMLDivElement>(null);
    const [{ width: trackWidth, height: trackHeight }, setTrackSize] = useState({ width: 0, height: 0 });
    // No custom weights means all lanes follow the available height together.
    const [weights, setWeights] = useState<number[]>();
    const laneDrag = useRef<{ id: number; y: number; extras: number[] } | null>(null);
    const [fitProject, setFitProject] = useState(true);
    // Pixels per second when zoomed (not fitted). Zoom in and out step by 1.5×.
    const [zoomScale, setZoomScale] = useState<number>();
    const fit = fitProject;
    const trailingSpace = fit ? 44 : 40;
    const fittedScale = trackWidth ? Math.max(0.001, (trackWidth - 96 - 44) / span) : Math.min(100, 36_000 / span);
    const scale = fit ? fittedScale : (zoomScale ?? Math.min(100, 36_000 / span));
    const maxZoom = 240;

    function zoom(factor: number) {
        const next = Math.max(fittedScale, Math.min(maxZoom, scale * factor));
        if (next <= fittedScale + 1e-6) {
            fitTimeline();
            return;
        }
        setZoomScale(next);
        setFitProject(false);
    }

    useEffect(() => {
        const element = tracks.current;
        if (!tracksExpanded || !element) return;
        const measure = () => setTrackSize({ width: element.clientWidth, height: element.clientHeight });
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        measure();
        return () => observer.disconnect();
    }, [tracksExpanded]);

    useEffect(() => {
        const element = tracks.current;
        if (!tracksExpanded || !element) return;
        if (!fit && playing) {
            const playhead = 96 + time * scale;
            if (playhead > element.scrollLeft + element.clientWidth - 24 || playhead < element.scrollLeft + 96) {
                element.scrollLeft = Math.max(0, playhead - 112);
            }
        }
    }, [tracksExpanded, fit, playing, time, scale]);
    const highlightBlocks = useMemo(() => stackBlocks(timeline.highlights.map(({ item, start, end }) => ({
        id: item.id, name: item.name, detail: `${seconds(start)}–${seconds(end)}`, start, end,
    })), 43 / scale), [timeline.highlights, scale]);
    const calloutBlocks = useMemo(() => stackBlocks(timeline.callouts.map(({ item, start, end }) => ({
        id: item.id, name: item.text || 'Untitled text', detail: `${seconds(start)}–${seconds(end)}`, start, end,
    })), 43 / scale), [timeline.callouts, scale]);
    const stacks = [cameraBlocks, routeBlocks, highlightBlocks, calloutBlocks, []]
        .map((blocks) => blocks.reduce((count, block) => Math.max(count, (block.row ?? 0) + 1), 1));
    const minimums = stacks.map((count) => 28 + (count - 1) * 23);
    // Keep every fitted lane equally tall, including when one has stacked clips.
    const fittedMinimum = Math.max(...minimums);
    const minimumHeight = rulerHeight + (weights
        ? minimums.reduce((sum, height) => sum + height, 0)
        : fittedMinimum * minimums.length);
    const extra = Math.max(0, trackHeight - minimumHeight);
    const weightSum = weights?.reduce((sum, weight) => sum + weight, 0) ?? 0;
    const heights = minimums.map((height, index) => weights && weightSum > 0
        ? height + extra * weights[index] / weightSum
        : fittedMinimum + extra / minimums.length);
    const laneExtras = heights.map((height, index) => height - minimums[index]);

    function distribute(index: number, pixels: number, extras: number[]) {
        const available = extras[index] + extras[index + 1];
        if (available <= 0) return;
        const next = Math.min(available, Math.max(0, pixels));
        setWeights(extras.map((value, i) => i === index ? next : i === index + 1 ? available - next : value));
    }

    function fitTimeline() {
        if (tracks.current) tracks.current.scrollLeft = 0;
        setFitProject(true);
        setZoomScale(undefined);
        setWeights(undefined);
    }

    function laneHandle(index: number) {
        const current = laneExtras[index];
        const available = current + laneExtras[index + 1];
        return (
            <div className="mc-lane-resizer" role="separator" tabIndex={available >= 1 ? 0 : -1}
                aria-label={'Resize ' + laneNames[index] + ' and ' + laneNames[index + 1] + ' tracks'}
                aria-orientation="horizontal" aria-disabled={available < 1}
                aria-valuemin={minimums[index]} aria-valuemax={Math.round(minimums[index] + available)}
                aria-valuenow={Math.round(heights[index])}
                title="Drag or use Up/Down to resize. Double-click to balance."
                onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0 || available < 1) return;
                    laneDrag.current = { id: event.pointerId, y: event.clientY, extras: laneExtras };
                    event.currentTarget.setPointerCapture(event.pointerId);
                    event.currentTarget.focus({ preventScroll: true });
                }}
                onPointerMove={(event) => {
                    const drag = laneDrag.current;
                    if (drag?.id === event.pointerId) {
                        distribute(index, drag.extras[index] + event.clientY - drag.y, drag.extras);
                    }
                }}
                onLostPointerCapture={() => { laneDrag.current = null; }}
                onDoubleClick={() => distribute(index, (available + minimums[index + 1] - minimums[index]) / 2, laneExtras)}
                onKeyDown={(event) => {
                    const next = { ArrowUp: current - 4, ArrowDown: current + 4, Home: 0, End: available, Enter: (available + minimums[index + 1] - minimums[index]) / 2 }[event.key];
                    if (next === undefined || available < 1) return;
                    event.preventDefault();
                    distribute(index, next, laneExtras);
                }} />
        );
    }
    const tickStep = Math.max(1, Math.ceil(Math.max(72 / scale, span / 180)));
    const marks = Array.from({ length: Math.floor(span / tickStep) + 1 }, (_, index) => index * tickStep);
    const lane = selection?.lane;
    const splitLane = lane === 'camera' || lane === 'route' ? lane : undefined;
    const selected = (splitLane === 'camera' ? cameraBlocks : routeBlocks).find(({ id }) => id === selection?.id);
    const scrubbing = useRef<number | null>(null);

    function seekPointer(event: PointerEvent<HTMLDivElement>) {
        onSeek((event.clientX - event.currentTarget.getBoundingClientRect().left) / scale);
    }

    function editor(lane: TripLane) {
        return {
            scale,
            selectedId: selection?.lane === lane ? selection.id : undefined,
            time,
            onSelect: (id: string) => onSelect(lane, id),
            onPause,
            onMove(block: EditorBlock, start: number) {
                if (block.stopIndex === undefined) return;
                const marker = nearestMarker(start, markers);
                const target = marker?.time ?? start;
                let index = block.stopIndex;
                const direction = target < block.start ? -1 : 1;
                for (let next = index + direction; stops[next]; next += direction) {
                    const boundary = (stops[index].start + stops[next].start) / 2;
                    if ((target - boundary) * direction < 0) break;
                    index = next;
                }
                onReorder(stops[block.stopIndex].destination.id, index, marker?.time);
            },
            onTrim(block: EditorBlock, end: number) {
                if (block.stopIndex === undefined) return;
                onTrim(lane, block.id, trimBlock(stops[block.stopIndex], lane, end, block.end - block.start, markers));
            },
            onSplit: (id: string) => onSplit(lane, id),
        };
    }

    // Overlay edges snap to narration markers first, then to scene edges
    // (scene start, arrival, scene end) within about 8 pixels.
    const edges = sceneEdges(timeline);
    function snapped(value: number, minimum = 0, maximum = Infinity) {
        const marker = nearestMarker(value, markers, minimum, maximum)?.time;
        if (marker !== undefined) return marker;
        const edge = snapTo(value, edges, 8 / scale);
        return edge !== undefined && edge >= minimum && edge <= maximum ? edge : undefined;
    }

    function storyEditor(lane: StoryLane) {
        const rounded = (time: number) => Math.round(time * 100) / 100;
        return {
            scale, time, onPause,
            selectedId: selection?.lane === lane ? selection.id : undefined,
            onSelect: (id: string) => onSelect(lane, id),
            onMove(block: EditorBlock, start: number) {
                const length = block.end - block.start;
                const startSnap = snapped(start);
                const endSnap = snapped(start + length);
                const next = startSnap ?? (endSnap !== undefined ? endSnap - length : rounded(Math.max(0, start)));
                onStoryTiming(lane, block.id, { startSeconds: Math.max(0, next), endSeconds: Math.max(0, next) + length });
            },
            onTrim(block: EditorBlock, end: number) {
                onStoryTiming(lane, block.id, { startSeconds: block.start, endSeconds: snapped(end, block.start) ?? Math.max(block.start, rounded(end)) });
            },
            onTrimStart(block: EditorBlock, start: number) {
                onStoryTiming(lane, block.id, { startSeconds: snapped(start, 0, block.end) ?? Math.max(0, Math.min(block.end, rounded(start))), endSeconds: block.end });
            },
        };
    }

    return (
        <section
            aria-label="Timeline"
            tabIndex={0}
            className="min-w-0 border-t border-white/10 bg-[#0D1512] text-white outline-teal-300"
            onKeyDown={(event) => {
                if (event.key.toLowerCase() !== 'm' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
                if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
                event.preventDefault();
                audio.addMarker(time);
            }}
        >
            <PlayBar time={time} total={total} playing={playing} onPlay={onPlay} onPause={onPause}>
                <input aria-label="Scrub preview" type="range" min={0} max={total || 1} step={0.01}
                    disabled={total <= 0} value={Math.min(total, time)}
                    onChange={(event) => onSeek(Number(event.target.value))}
                    className="min-w-14 flex-1 accent-teal-300 focus-visible:outline-2 focus-visible:outline-teal-300" />
                <button type="button" aria-expanded={tracksExpanded} aria-controls="studio-preview-tracks"
                    onClick={onToggleTracks} data-testid="advanced-timeline-toggle"
                    title={tracksExpanded ? 'Back to the scene storyboard' : 'Open the track timeline: camera, route, highlight, text, and narration lanes'}
                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-2.5 text-xs font-semibold text-teal-100 hover:bg-white/10">
                    <ListTree size={15} aria-hidden="true" /> {t(tracksExpanded ? 'Storyboard' : 'Advanced timeline')}
                </button>
                {tracksExpanded && (
                    <div className="mc-timeline-view-controls" role="group" aria-label="Timeline view">
                        <button type="button" aria-controls="studio-preview-tracks"
                            title="Fit the whole project and make all tracks the same height"
                            data-fitted={fit && !weights} onClick={fitTimeline}
                            className="mc-fit-timeline">
                            Fit
                        </button>
                        <button type="button" aria-controls="studio-preview-tracks" aria-label="Zoom timeline out"
                            title="Zoom out" disabled={fit} onClick={() => zoom(1 / 1.5)}>
                            −
                        </button>
                        <button type="button" aria-controls="studio-preview-tracks" aria-label="Zoom timeline in"
                            title="Zoom in for precise edits" disabled={scale >= maxZoom} onClick={() => zoom(1.5)}>
                            +
                        </button>
                    </div>
                )}
                {tracksExpanded && splitLane && selected && (
                    <button
                        type="button"
                        disabled={!canSplit(selected, time)}
                        title={splitLane === 'camera' ? 'Place the playhead inside the selected hold' : 'Place the playhead inside the selected route'}
                        onClick={() => onSplit(splitLane, selected.id)}
                        aria-label="Split at playhead"
                        className="mc-timeline-split inline-flex min-h-8 items-center gap-1.5 rounded-md border border-white/15 px-2 text-xs text-teal-100 hover:bg-white/10 disabled:opacity-45"
                    >
                        <Scissors size={14} aria-hidden="true" /> <span>Split at playhead</span>
                    </button>
                )}
            </PlayBar>
            {!tracksExpanded && strip}
            {tracksExpanded && (
                <div className="mc-timeline-heading">
                    <div className="mc-timeline-title"><h2>Timeline</h2>{cameraStyleBadge}</div>
                    <label title={'Narration audio, up to ' + narrationLimitMB + ' MB'}>
                        <Upload size={13} aria-hidden="true" /> {audio.loading ? 'Decoding…' : narration ? 'Replace audio' : 'Upload audio'}
                        <input type="file" className="sr-only" accept={narrationAccept} aria-label="Upload narration audio"
                            onChange={(event) => {
                                const input = event.currentTarget;
                                if (input.files?.[0]) void audio.upload(input.files[0]);
                                input.value = '';
                            }} />
                    </label>
                    <button type="button" disabled={!narration} aria-keyshortcuts="M" onClick={() => audio.addMarker(time)}>
                        <Flag size={13} aria-hidden="true" /> Add marker
                    </button>
                    {(audio.error || audio.sessionOnly) && <p role="status">{audio.error || 'Audio is kept for this session only.'}</p>}
                </div>
            )}
            <div ref={tracks} aria-label="Timeline tracks" tabIndex={tracksExpanded ? 0 : undefined}
                id="studio-preview-tracks" hidden={!tracksExpanded} className="overflow-x-auto pb-2"
                style={{ minHeight: minimumHeight + (fit ? 0 : 16) }}>
                <div
                    className="relative grid min-w-full grid-cols-[6rem_minmax(0,1fr)]"
                    style={{ width: 96 + span * scale + trailingSpace, gridTemplateRows: [rulerHeight, ...heights].map((height) => height + "px").join(" ") }}
                >
                    <div className="sticky left-0 z-20 flex items-center border-b border-white/10 bg-[#15241e] px-2 text-xs font-semibold sm:px-3">Time</div>
                    <div
                        aria-label="Playhead"
                        aria-disabled={total <= 0}
                        aria-valuemin={0}
                        aria-valuemax={total}
                        aria-valuenow={time}
                        aria-valuetext={seconds(time)}
                        role="slider"
                        tabIndex={total > 0 ? 0 : -1}
                        className="relative h-10 touch-none cursor-ew-resize border-b border-white/10 bg-[#12211c] outline-teal-300 select-none"
                        onPointerDown={(event) => {
                            if (!event.isPrimary || event.button !== 0 || total <= 0) return;
                            scrubbing.current = event.pointerId;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            seekPointer(event);
                        }}
                        onPointerMove={(event) => { if (scrubbing.current === event.pointerId) seekPointer(event); }}
                        onPointerUp={(event) => {
                            if (scrubbing.current !== event.pointerId) return;
                            scrubbing.current = null;
                            seekPointer(event);
                        }}
                        onLostPointerCapture={() => { scrubbing.current = null; }}
                        onKeyDown={(event) => {
                            const step = event.shiftKey ? 1 : 0.1;
                            const target = { ArrowLeft: time - step, ArrowRight: time + step, Home: 0, End: total }[event.key];
                            if (target === undefined) return;
                            event.preventDefault();
                            onSeek(target);
                        }}
                    >
                        {marks.map((second) => (
                            <span
                                key={second}
                                className="pointer-events-none absolute bottom-0 border-l border-white/20 pt-1 pb-3 pl-1 text-[10px] text-slate-300"
                                style={{ left: second * scale }}
                            >
                                {seconds(second)}
                            </span>
                        ))}
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0 z-30 h-3 w-4 -translate-x-1/2 rounded-t bg-teal-300"
                            style={{ left: time * scale }}
                        />
                    </div>
                    <TimelineTrack label="Camera" stacks={stacks[0]} resize={laneHandle(0)} blocks={cameraBlocks} editor={editor('camera')}>
                        {!stops.length && <p className="mc-camera-empty px-2 py-4 text-xs text-slate-400">Add a place to start.</p>}
                    </TimelineTrack>
                    <TimelineTrack label="Route" stacks={stacks[1]} resize={laneHandle(1)} blocks={routeBlocks} editor={editor('route')} />
                    <TimelineTrack label="Highlight" stacks={stacks[2]} resize={laneHandle(2)} blocks={highlightBlocks} editor={storyEditor('highlight')} />
                    <TimelineTrack label="Text" stacks={stacks[3]} resize={laneHandle(3)} blocks={calloutBlocks} editor={storyEditor('callout')} />
                    <TimelineTrack label="Narration" stacks={1}>
                        <NarrationTrack
                            narration={narration}
                            peaks={audio.peaks}
                            pixelsPerSecond={scale}
                            onSeek={onSeek}
                        />
                    </TimelineTrack>
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-10 bottom-0 z-[15] w-px bg-teal-300 shadow-[0_0_8px_#14b8a6]"
                        style={{ left: 96 + time * scale }}
                    />
                </div>
            </div>
        </section>
    );
}
