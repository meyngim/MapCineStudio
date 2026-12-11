import { cameraEasings, createKeyframe, flightProfileForEasing } from '@/data/camera-presets';
import { angularDelta, cinematicFrame, cruiseZoom, earthOpeningFrame, greatCirclePoint } from '@/data/flight-math';
import type { FlightProfile, FlightViewport } from '@/data/flight-math';
import { holdFrame } from '@/data/hold-motion';
import { durationLimits, travelDefaults } from '@/data/routes';
import { sceneView } from '@/data/scene-view';
import type { Coordinate } from '@/data/routes';
import type { Callout, CameraKeyframe, Destination, FlowArrow, Highlight, NarrationMarker, OverlayTiming, RouteSegment, TripTiming } from '@/types/project';

export { greatCirclePoint };

export type CameraFraming = {
    center: Coordinate;
    zoom: number;
    pitch: number;
    bearing: number;
};

type Span = { start: number; end: number };
type Flight = Span & {
    type: 'flight';
    from: CameraFraming;
    to: CameraFraming;
    easing: CameraKeyframe['easing'];
    arc?: { profile: FlightProfile; cruise: number; final: boolean; opening?: boolean };
    destinationId: string;
};
type Hold = Span & { type: 'hold'; framing: CameraFraming; motion: NonNullable<CameraKeyframe['holdMotion']>; destinationId: string };
type RouteBlock = Span & { type: 'route'; route: RouteSegment };
type HighlightBlock = Span & { type: 'highlight'; item: Highlight };
type CalloutBlock = Span & { type: 'callout'; item: Callout };
type TimelineBlock = Flight | Hold | RouteBlock | HighlightBlock | CalloutBlock;
type TimelineStop = Span & {
    destination: Destination;
    keyframe: CameraKeyframe;
    flight?: Flight;
    hold: Hold;
    route?: RouteBlock;
};

export type Timeline = ReturnType<typeof buildTimeline>;

function framing(destination: Destination, keyframe: CameraKeyframe): CameraFraming {
    return sceneView(destination, keyframe);
}

export function buildTimeline(
    trip: TripTiming & { highlights?: Highlight[]; callouts?: Callout[]; flowArrows?: FlowArrow[] },
    viewport: FlightViewport = { width: 640, height: 360 },
) {
    const blocks: TimelineBlock[] = [];
    const cameraBlocks: (Flight | Hold)[] = [];
    let total = 0;
    let previous: CameraFraming | undefined;

    const stops = trip.destinations.map((destination, index): TimelineStop => {
        const keyframe = trip.keyframes[destination.id] ?? createKeyframe(destination);
        const target = framing(destination, keyframe);
        const start = total;
        const incoming = trip.routes[index - 1];
        const flightSeconds = (incoming?.duration ?? (index === 0 && trip.earthZoomOpening ? travelDefaults.Fly.duration : 0)) / keyframe.flightSpeed;
        let flight: Flight | undefined;
        let route: RouteBlock | undefined;

        if (flightSeconds > 0) {
            total += flightSeconds;
            const profile = flightProfileForEasing(keyframe.easing);
            let origin: CameraFraming;
            let arc: Flight['arc'];
            if (!previous) {
                const openingProfile = profile ?? 'cinematic';
                const sweep = openingProfile === 'atlas' ? 8 : 16;
                origin = { center: target.center, zoom: Math.min(2.2, target.zoom), pitch: 0, bearing: target.bearing - sweep };
                arc = { profile: openingProfile, cruise: target.zoom, final: index === trip.destinations.length - 1, opening: true };
            } else {
                origin = previous;
                const liftScale = incoming?.travelMode === 'Fly' || incoming?.kind === 'Move' ? 1 : 0.6;
                arc = profile
                    ? { profile, cruise: cruiseZoom(origin, target, viewport, profile, liftScale), final: index === trip.destinations.length - 1 }
                    : undefined;
            }
            flight = { type: 'flight', start, end: total, from: origin, to: target, easing: keyframe.easing, arc, destinationId: destination.id };
            blocks.push(flight);
            cameraBlocks.push(flight);
        }

        if (incoming) {
            route = { type: 'route', start, end: total, route: incoming };
            blocks.push(route);
        }

        const hold: Hold = { type: 'hold', start: total, end: total + keyframe.holdSeconds, framing: target, motion: keyframe.holdMotion ?? 'none', destinationId: destination.id };
        total = hold.end;
        blocks.push(hold);
        if (hold.start < hold.end) cameraBlocks.push(hold);
        previous = target;

        return { start, end: total, destination, keyframe, flight, hold, route };
    });

    const highlights = (trip.highlights ?? []).map((item): HighlightBlock => ({
        type: 'highlight', item, start: item.startSeconds, end: item.endSeconds,
    }));
    const callouts = (trip.callouts ?? []).map((item): CalloutBlock => ({
        type: 'callout', item, start: item.startSeconds, end: item.endSeconds,
    }));
    const arrows = (trip.flowArrows ?? []).flatMap((arrow) => {
        const stop = stops.find(({ route }) => route && linksRoute(arrow, route.route));
        return stop?.flight ? [{ arrow, start: stop.flight.start, end: stop.flight.end }] : [];
    });
    if (highlights.length || callouts.length) {
        blocks.push(...highlights, ...callouts);
        blocks.sort((a, b) => a.start - b.start);
    }
    return { blocks, cameraBlocks, stops, total: Math.round(total * 1e9) / 1e9, highlights, callouts, arrows };
}

export function linksRoute(arrow: FlowArrow, route: RouteSegment) {
    return (arrow.fromId === route.fromId && arrow.toId === route.toId)
        || (arrow.fromId === route.toId && arrow.toId === route.fromId);
}

export function visibleAt({ start, end }: Span, time: number) {
    return start <= time && time < end;
}

export function changeOverlayTiming(window: OverlayTiming, edge: keyof OverlayTiming, value: number): OverlayTiming {
    if (!Number.isFinite(value)) return window;
    return edge === 'startSeconds'
        ? { startSeconds: Math.max(0, Math.min(value, window.endSeconds)), endSeconds: window.endSeconds }
        : { startSeconds: window.startSeconds, endSeconds: Math.max(window.startSeconds, value) };
}

export function cameraAtTime(trip: TripTiming, time: number, timeline = buildTimeline(trip)): CameraFraming | undefined {
    const block = timeline.cameraBlocks.find(({ end }) => end > Math.max(0, time));
    if (time >= timeline.total || !block) return timeline.stops.at(-1)?.hold.framing;
    if (block.type === 'hold') return holdFrame(block.framing, block.motion, time - block.start, block.end - block.start);

    const { start, end, from, to, easing, arc } = block;
    const fraction = Math.max(0, time - start) / (end - start);
    if (arc?.opening) return earthOpeningFrame(from, to, fraction, arc.profile);
    if (arc) return cinematicFrame(from, to, fraction, arc.cruise, arc.profile, arc.final);
    const progress = cameraEasings[easing](fraction);
    const interpolate = (a: number, b: number) => a + (b - a) * progress;
    return {
        center: greatCirclePoint(from.center, to.center, progress),
        zoom: interpolate(from.zoom, to.zoom),
        pitch: interpolate(from.pitch, to.pitch),
        bearing: from.bearing + angularDelta(from.bearing, to.bearing) * progress,
    };
}

export function nearestMarker(time: number, markers: NarrationMarker[], minimum = 0, maximum = Infinity) {
    let nearest: NarrationMarker | undefined;
    let distance = 0.3 + 1e-9;

    for (const marker of markers) {
        const difference = Math.abs(time - marker.time);
        if (marker.time >= minimum && marker.time <= maximum && difference < distance) {
            nearest = marker;
            distance = difference;
        }
    }

    return nearest;
}

// The moments a dragged overlay edge snaps to in the Advanced timeline: the
// start and end of every scene and the moment the camera arrives.
export function sceneEdges(timeline: Pick<Timeline, 'stops'>) {
    return [...new Set(timeline.stops.flatMap(({ start, hold, end }) => [start, hold.start, end]))];
}

// The nearest edge within `tolerance` seconds, or undefined.
export function snapTo(time: number, edges: number[], tolerance: number) {
    let best: number | undefined;
    let distance = tolerance + 1e-9;
    for (const edge of edges) {
        const difference = Math.abs(time - edge);
        if (difference < distance) {
            best = edge;
            distance = difference;
        }
    }
    return best;
}

export function trimBlock(stop: TimelineStop, kind: 'camera' | 'route', edge: number, originalLength: number, markers: NarrationMarker[]) {
    const start = kind === 'camera' ? stop.hold.start : stop.route?.start ?? stop.start;
    const speed = kind === 'route' ? stop.keyframe.flightSpeed : 1;
    const minimum = kind === 'route' ? Math.min(durationLimits.min, originalLength * speed) : 0;
    const marker = nearestMarker(edge, markers, start + minimum / speed);
    return marker
        ? (marker.time - start) * speed
        : Math.max(minimum, Math.round((edge - start) * speed * 100) / 100);
}
