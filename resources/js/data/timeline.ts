import { cameraEasings, createKeyframe } from '@/data/camera-presets';
import { durationLimits, travelDefaults } from '@/data/routes';
import type { Coordinate } from '@/data/routes';
import type { Callout, CameraKeyframe, Destination, FlowArrow, Highlight, NarrationMarker, OverlayTiming, RouteSegment, TripTiming } from '@/types/project';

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
    destinationId: string;
};
type Hold = Span & { type: 'hold'; framing: CameraFraming; destinationId: string };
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
    return { center: [destination.lng, destination.lat], zoom: keyframe.zoom, pitch: keyframe.tilt, bearing: keyframe.bearing };
}

export function buildTimeline(trip: TripTiming & { highlights?: Highlight[]; callouts?: Callout[]; flowArrows?: FlowArrow[] }) {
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
            const origin = previous ?? { center: target.center, zoom: 2, pitch: 0, bearing: 0 };
            flight = { type: 'flight', start, end: total, from: origin, to: target, easing: keyframe.easing, destinationId: destination.id };
            blocks.push(flight);
            cameraBlocks.push(flight);
        }

        if (incoming) {
            route = { type: 'route', start, end: total, route: incoming };
            blocks.push(route);
        }

        const hold: Hold = { type: 'hold', start: total, end: total + keyframe.holdSeconds, framing: target, destinationId: destination.id };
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
    return { blocks, cameraBlocks, stops, total, highlights, callouts, arrows };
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

function unitVector([lng, lat]: Coordinate) {
    const latitude = lat * Math.PI / 180;
    const longitude = lng * Math.PI / 180;
    return [Math.cos(latitude) * Math.cos(longitude), Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude)];
}

export function greatCirclePoint(from: Coordinate, to: Coordinate, progress: number): Coordinate {
    if (progress <= 0) return from;
    if (progress >= 1) return to;

    const start = unitVector(from);
    const end = unitVector(to);
    const dot = start.reduce((sum, value, index) => sum + value * end[index], 0);
    const tangent = end.map((value, index) => value - dot * start[index]);
    const length = Math.hypot(...tangent);
    const angle = Math.atan2(length, dot);
    if (angle < 1e-9) return from;

    // Choose the eastward great circle for antipodal points, as the route preview does.
    const longitude = from[0] * Math.PI / 180;
    const direction = length > 1e-9 ? tangent.map((value) => value / length) : [-Math.sin(longitude), Math.cos(longitude), 0];
    const distance = angle * progress;
    const [x, y, z] = start.map((value, index) => value * Math.cos(distance) + direction[index] * Math.sin(distance));
    return [Math.atan2(y, x) * 180 / Math.PI, Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI];
}

export function cameraAtTime(trip: TripTiming, time: number, timeline = buildTimeline(trip)): CameraFraming | undefined {
    const block = timeline.cameraBlocks.find(({ end }) => end > Math.max(0, time));
    if (!block) return timeline.stops.at(-1)?.hold.framing;
    if (block.type === 'hold') return block.framing;

    const { start, end, from, to, easing } = block;
    const progress = cameraEasings[easing]((Math.max(0, time) - start) / (end - start));
    const interpolate = (a: number, b: number) => a + (b - a) * progress;
    return {
        center: greatCirclePoint(from.center, to.center, progress),
        zoom: interpolate(from.zoom, to.zoom),
        pitch: interpolate(from.pitch, to.pitch),
        bearing: interpolate(from.bearing, to.bearing),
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

export function trimBlock(stop: TimelineStop, kind: 'camera' | 'route', edge: number, originalLength: number, markers: NarrationMarker[]) {
    const start = kind === 'camera' ? stop.hold.start : stop.route?.start ?? stop.start;
    const speed = kind === 'route' ? stop.keyframe.flightSpeed : 1;
    const minimum = kind === 'route' ? Math.min(durationLimits.min, originalLength * speed) : 0;
    const marker = nearestMarker(edge, markers, start + minimum / speed);
    return marker
        ? (marker.time - start) * speed
        : Math.max(minimum, Math.round((edge - start) * speed * 100) / 100);
}
