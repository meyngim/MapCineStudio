import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { angularDelta, cinematicFrame, cruiseZoom, distanceKm, earthOpeningFrame, minimumFlightSeconds, recommendedFlightSeconds, routeBearing } from '../../resources/js/data/flight-math.ts';

// The browser build maps "@/…" to resources/js; use the same alias in native Node tests.
registerHooks({ resolve(specifier, context, next) {
    return next(specifier.startsWith('@/') ? new URL(`../../resources/js/${specifier.slice(2)}.ts`, import.meta.url).href : specifier, context);
} });

const { buildTimeline, cameraAtTime } = await import('../../resources/js/data/timeline.ts');
const { allocateDurations, durationBounds, retimeCameraTrip } = await import('../../resources/js/data/trip-pacing.ts');
const { connectDestinations } = await import('../../resources/js/data/routes.ts');

const left = { center: [103.45, 13.62], zoom: 9, pitch: 15, bearing: 175 };
const right = { center: [107.04, 13.88], zoom: 10, pitch: 17, bearing: -175 };
const wide = { width: 640, height: 360 };
const tall = { width: 202.5, height: 360 };

function fixture() {
    const destinations = [
        ['Cambodia', 104.92, 12.50, 5], ['Angkor Chum', 103.45, 13.62, 7],
        ['Ou Chum', 107.04, 13.88, 6.4], ['Tuek Chhou', 104.11, 10.70, 7.5],
    ].map(([name, lng, lat, zoom], i) => ({ id: String(i), name, lng, lat, zoom, icon: 'pin', boundaryColor: '#fff' }));
    return { destinations, routes: connectDestinations(destinations, []), keyframes: {}, earthZoomOpening: false, highlights: [], callouts: [], flowArrows: [] };
}

test('flight pacing favors distance and stays bounded', () => {
    assert.ok(recommendedFlightSeconds(400) > recommendedFlightSeconds(30));
    assert.ok(minimumFlightSeconds(2500) > minimumFlightSeconds(30));
    assert.ok(recommendedFlightSeconds(20000) <= 10);
    assert.ok(distanceKm([179, 30], [-179, 30]) < 210);
    const { routes } = fixture();
    assert.ok(routes[0].duration < routes[2].duration);
});

test('portrait framing backs out on a wide route and then lands at the exact endpoint', () => {
    const portrait = cruiseZoom(left, right, tall, 'cinematic');
    assert.ok(portrait < cruiseZoom(left, right, wide, 'cinematic'));
    assert.deepEqual(cinematicFrame(left, right, 0, portrait, 'cinematic', true), left);
    assert.deepEqual(cinematicFrame(left, right, 1, portrait, 'cinematic', true), right);
    const near = cinematicFrame(left, right, .998, portrait, 'cinematic', true);
    assert.ok(Math.abs(near.zoom - right.zoom) < 0.0001);
    assert.deepEqual(near.center, right.center);
    assert.equal(angularDelta(175, -175), 10);
});

test('date-line crossing stays on the short path without excessive zoom out', () => {
    const from = { center: [179, 30], zoom: 8, pitch: 0, bearing: 0 };
    const to = { ...from, center: [-179, 30] };
    const zoom = cruiseZoom(from, to, wide, 'cinematic');
    const middle = cinematicFrame(from, to, .5, zoom, 'cinematic', false);
    assert.ok(zoom > 6);
    assert.ok(Math.abs(middle.center[0]) > 179.9);
});

test('whole-trip duration preserves route IDs, lands, and reaches the requested end time', () => {
    const initial = fixture();
    const styled = { ...initial, ...retimeCameraTrip(initial, undefined, 'wide-atlas') };
    assert.equal(styled.keyframes['3'].easing, 'Atlas');
    const adjusted = { ...styled, ...retimeCameraTrip(styled, 18) };
    const timeline = buildTimeline(adjusted, tall);
    assert.equal(timeline.total, 18);
    assert.deepEqual(adjusted.routes.map(({ id }) => id), initial.routes.map(({ id }) => id));
    assert.ok(timeline.stops.at(-1).keyframe.holdSeconds >= .65);
    assert.ok(timeline.stops.at(-1).flight.arc.final);
    assert.deepEqual(cameraAtTime(adjusted, 18, timeline).center, [104.11, 10.70]);
});

test('duration guardrails respect short legs, held stops, and existing narration', () => {
    assert.deepEqual(allocateDurations([{ base: 8, min: 5, max: 9 }, { base: 2, min: 1, max: 5 }], 8), [6.4, 1.6]);
    const trip = { ...fixture(), narration: { filename: 'voice.mp3', duration: 26.234, markers: [{ time: 7, label: 'Stop' }] },
        callouts: [{ id: 'note', destinationId: '1', text: 'Arrival', kind: 'text', startSeconds: 6, endSeconds: 9 }] };
    const { min } = durationBounds(trip);
    assert.equal(min, 26.3);
    const adjusted = { ...trip, ...retimeCameraTrip(trip, 5) };
    assert.equal(buildTimeline(adjusted).total, min);
    assert.deepEqual(adjusted.callouts, trip.callouts);
    assert.deepEqual(adjusted.narration, trip.narration);
});

test('without narration, overlays follow the retimed trip', () => {
    const initial = fixture();
    const start = buildTimeline(initial).stops[1].hold.start;
    const trip = { ...initial, callouts: [{ id: 'note', destinationId: '1', text: 'Arrival', kind: 'text', startSeconds: start, endSeconds: start + .25 }] };
    const adjusted = { ...trip, ...retimeCameraTrip(trip, 20) };
    const target = buildTimeline(adjusted).stops[1].hold.start;
    assert.ok(Math.abs(adjusted.callouts[0].startSeconds - target) < 1e-8);
});

test('hold styles stay centered and return to the base pose without a jump', async () => {
    const { holdFrame } = await import('../../resources/js/data/hold-motion.ts');
    for (const style of ['none', 'float', 'push', 'orbit']) {
        assert.equal(holdFrame(left, style, 0, 3), left);
        assert.equal(holdFrame(left, style, 3, 3), left);
        const mid = holdFrame(left, style, .9, 3);
        assert.deepEqual(mid.center, left.center);
        if (style === 'none') assert.equal(mid, left);
        else assert.ok(Math.abs(mid.zoom - left.zoom) > .01 || Math.abs(mid.bearing - left.bearing) > 1);
        const edge = holdFrame(left, style, 2.999, 3);
        assert.ok(Math.abs(edge.zoom - left.zoom) < .00001);
    }
});

test('flight easing and hold style change the timeline frame without changing its timing', async () => {
    const { createKeyframe, cameraPresets, presetKeyframes } = await import('../../resources/js/data/camera-presets.ts');
    const trip = fixture();
    const selected = trip.destinations[1];
    const base = createKeyframe(selected);
    trip.keyframes[selected.id] = { ...base, easing: 'Linear', holdMotion: 'none', holdSeconds: 3 };
    const before = buildTimeline(trip);
    const changed = { ...trip, keyframes: { ...trip.keyframes, [selected.id]: { ...base, easing: 'Ease In', holdMotion: 'orbit', holdSeconds: 3 } } };
    const after = buildTimeline(changed);
    const block = after.stops[1];
    const flightTime = block.flight.start + (block.flight.end - block.flight.start) * .34;
    const holdTime = block.hold.start + 1;
    assert.equal(before.total, after.total);
    assert.notDeepEqual(cameraAtTime(trip, flightTime, before), cameraAtTime(changed, flightTime, after));
    assert.notDeepEqual(cameraAtTime(trip, holdTime, before), cameraAtTime(changed, holdTime, after));
    assert.deepEqual(cameraAtTime(changed, block.hold.end, after), block.hold.framing);
    assert.equal(after.stops[2].keyframe.easing, 'Smooth');
    assert.equal(presetKeyframes(cameraPresets[0], trip.destinations, changed.keyframes)[selected.id].holdMotion, 'orbit');
});

test('applied camera style stays identifiable after per-stop edits and save reload', async () => {
    const { describeTripCameraStyle } = await import('../../resources/js/data/trip-pacing.ts');
    const { parseProjectData, collectProjectData, emptyProjectData } = await import('../../resources/js/stores/project-data.ts');
    const initial = { ...emptyProjectData(), ...fixture() };
    const applied = { ...initial, ...retimeCameraTrip(initial, undefined, 'gentle-glide'), tripCameraPreset: 'gentle-glide' };
    assert.deepEqual(describeTripCameraStyle(applied.tripCameraPreset, applied.destinations, applied.keyframes).customizedStops, []);
    const retimed = { ...applied, ...retimeCameraTrip(applied, 22) };
    assert.deepEqual(describeTripCameraStyle(retimed.tripCameraPreset, retimed.destinations, retimed.keyframes).customizedStops, []);
    const legacy = { ...applied };
    delete legacy.tripCameraPreset;
    assert.equal(parseProjectData(legacy).tripCameraPreset, 'gentle-glide');
    for (const field of ['zoom', 'tilt', 'bearing']) {
        const changed = { ...applied, keyframes: { ...applied.keyframes, '1': { ...applied.keyframes['1'], [field]: applied.keyframes['1'][field] + 1 } } };
        const loaded = parseProjectData(JSON.parse(JSON.stringify(collectProjectData(changed))));
        assert.equal(loaded.tripCameraPreset, 'gentle-glide');
        assert.deepEqual(describeTripCameraStyle(loaded.tripCameraPreset, loaded.destinations, loaded.keyframes).customizedStops, ['1']);
    }
});

test('undo and redo restore preset identity with its keyframes', async () => {
    const { createProjectHistory, snapshotProject } = await import('../../resources/js/stores/project-history.ts');
    const history = createProjectHistory();
    const initial = fixture();
    const applied = { ...initial, ...retimeCameraTrip(initial, undefined, 'wide-atlas'), tripCameraPreset: 'wide-atlas' };
    const before = snapshotProject(initial);
    const after = snapshotProject(applied);
    assert.equal(history.record(before, after), true);
    assert.equal(history.undo(after).tripCameraPreset, undefined);
    assert.equal(history.redo(before).tripCameraPreset, 'wide-atlas');
});

test('earthOpeningFrame starts at origin, stays flat early, tilts up on final approach, and ends at target', () => {
    const origin = { center: left.center, zoom: 2, pitch: 0, bearing: -16 };
    const target = { center: left.center, zoom: 14, pitch: 48, bearing: 10 };
    assert.deepEqual(earthOpeningFrame(origin, target, 0), origin);
    assert.deepEqual(earthOpeningFrame(origin, target, 1), target);
    const early = earthOpeningFrame(origin, target, 0.2);
    assert.equal(early.pitch, origin.pitch);
    assert.ok(early.zoom > origin.zoom);
    const approach = earthOpeningFrame(origin, target, 0.85);
    assert.ok(approach.pitch > target.pitch * 0.7 && approach.pitch < target.pitch);
});

test('cinematicFrame banks toward routeBearing mid-flight for distant stops and hits exact endpoints', () => {
    const from = { center: [103.45, 13.62], zoom: 10, pitch: 20, bearing: 0 };
    const to = { center: [104.45, 14.62], zoom: 10, pitch: 20, bearing: 0 };
    const cruise = cruiseZoom(from, to, wide, 'cinematic');
    assert.deepEqual(cinematicFrame(from, to, 0, cruise, 'cinematic', false), from);
    assert.deepEqual(cinematicFrame(from, to, 1, cruise, 'cinematic', false), to);
    const mid = cinematicFrame(from, to, 0.5, cruise, 'cinematic', false);
    const heading = routeBearing(from.center, to.center);
    assert.ok(angularDelta(0, mid.bearing) > 0 && angularDelta(0, heading) > 0);
    assert.ok(Math.abs(angularDelta(0, mid.bearing)) <= 10);
});

test('all travel modes and Move routes get smart arc flights for cinematic easings', async () => {
    const { createKeyframe } = await import('../../resources/js/data/camera-presets.ts');
    const easings = ['Smooth', 'Glide', 'Atlas', 'Slow Push In', 'Fast Dive'];
    const modes = ['Drive', 'Sail', 'Transit', 'Walk', 'Fly', 'Move'];
    for (const mode of modes) {
        for (const easing of easings) {
            const trip = fixture();
            trip.routes[0] = mode === 'Move'
                ? { ...trip.routes[0], kind: 'Move', travelMode: 'Fly', showLine: false }
                : { ...trip.routes[0], kind: 'Route', travelMode: mode };
            trip.keyframes['1'] = { ...createKeyframe(trip.destinations[1]), easing };
            const flight = buildTimeline(trip, wide).stops[1].flight;
            assert.ok(flight?.arc, `${mode} with ${easing} gets smart arc`);
        }
    }
});

test('Slow Push In and Fast Dive camera easings land with zero velocity', async () => {
    const { cameraEasings } = await import('../../resources/js/data/camera-presets.ts');
    for (const name of ['Slow Push In', 'Fast Dive']) {
        assert.equal(cameraEasings[name](0), 0);
        assert.equal(cameraEasings[name](1), 1);
        assert.ok(1 - cameraEasings[name](0.999) < 0.0005, `${name} eases into landing`);
    }
});

test('presetKeyframes preserves street-level and regional zoom levels across presets', async () => {
    const { cameraPresets, presetKeyframes } = await import('../../resources/js/data/camera-presets.ts');
    const stops = [
        { id: 'street', name: 'Landmark', lng: 2.2945, lat: 48.8584, zoom: 15, icon: 'pin', boundaryColor: '#fff' },
        { id: 'regional', name: 'Region', lng: 104.92, lat: 12.50, zoom: 7, icon: 'pin', boundaryColor: '#fff' },
    ];
    for (const preset of cameraPresets) {
        const frames = presetKeyframes(preset, stops);
        assert.ok(frames.street.zoom >= 15 && frames.street.zoom <= 17, `${preset.id} keeps street zoom`);
        assert.ok(frames.regional.zoom >= 7 && frames.regional.zoom <= 8, `${preset.id} keeps regional zoom`);
    }
});
