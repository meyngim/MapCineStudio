import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

// The browser build maps "@/…" to resources/js; use the same alias in native Node tests.
registerHooks({ resolve(specifier, context, next) {
    return next(specifier.startsWith('@/') ? new URL(`../../resources/js/${specifier.slice(2)}.ts`, import.meta.url).href : specifier, context);
} });

const { sceneView, viewToKeyframe, viewsDiffer, withoutCenter } = await import('../../resources/js/data/scene-view.ts');
const { parseProjectData } = await import('../../resources/js/stores/project-data.ts');
const { currentProjectVersion, migrateProject } = await import('../../resources/js/stores/project-migrations.ts');
const { buildTimeline, cameraAtTime } = await import('../../resources/js/data/timeline.ts');
const { resetSceneKeyframe } = await import('../../resources/js/data/trip-pacing.ts');

const v1 = JSON.parse(readFileSync(new URL('./fixtures/project-v1.json', import.meta.url), 'utf8'));
const tokyo = { lng: 139.65, lat: 35.68 };

test('a view centred on the place stores closeness, angle, and rotation but no centre', () => {
    const changes = viewToKeyframe(tokyo, { center: [139.65, 35.68], zoom: 12.3456, pitch: 33.6, bearing: -20.4 });
    assert.deepEqual(changes, { zoom: 12.35, tilt: 34, bearing: -20, center: undefined });
});

test('an off-centre view stores the centre, on the same side of the date line as the place', () => {
    const fiji = { lng: 179.5, lat: -17.7 };
    const changes = viewToKeyframe(fiji, { center: [-179.5, -17.7], zoom: 8, pitch: 0, bearing: 0 });
    assert.deepEqual(changes.center, [180.5, -17.7]);
});

test('angle and closeness are clamped to what the camera allows, rotation is wrapped', () => {
    const changes = viewToKeyframe(tokyo, { center: [139.65, 35.68], zoom: 30, pitch: 85, bearing: 200 });
    assert.equal(changes.zoom, 22);
    assert.equal(changes.tilt, 70);
    assert.equal(changes.bearing, -160);
});

test('a tiny drift is not a change, a visible move is', () => {
    const base = { center: [139.65, 35.68], zoom: 12, pitch: 30, bearing: 10 };
    assert.equal(viewsDiffer(base, { ...base, pitch: 30.5, zoom: 12.02 }), false);
    assert.equal(viewsDiffer(base, { ...base, pitch: 40 }), true);
    assert.equal(viewsDiffer(base, { ...base, bearing: 12 }), true);
    assert.equal(viewsDiffer(base, { ...base, center: [139.66, 35.68] }), true);
    // Rotation compares around the circle: 179 and -179 are 2 degrees apart.
    assert.equal(viewsDiffer({ ...base, bearing: 179.6 }, { ...base, bearing: -179.8 }), false);
});

test('a scene view uses the stored centre when there is one', () => {
    const keyframe = { zoom: 10, tilt: 20, bearing: 5 };
    assert.deepEqual(sceneView(tokyo, keyframe).center, [139.65, 35.68]);
    assert.deepEqual(sceneView(tokyo, { ...keyframe, center: [139.7, 35.7] }).center, [139.7, 35.7]);
    assert.equal('center' in withoutCenter({ ...keyframe, center: [1, 2] }), false);
});

test('a version 1 project upgrades to the current version and plays exactly the same', () => {
    assert.equal(currentProjectVersion >= 2, true);
    const migrated = migrateProject(structuredClone(v1));
    assert.equal(migrated.version, currentProjectVersion);
    const project = parseProjectData(structuredClone(v1));
    assert.equal(project.version, currentProjectVersion);
    assert.equal(Object.values(project.keyframes).some((keyframe) => 'center' in keyframe), false);
    // The camera at every moment matches a timeline built straight from the old JSON.
    const before = buildTimeline(v1);
    const after = buildTimeline(project);
    assert.equal(after.total, before.total);
    for (let time = 0; time <= before.total; time += 0.25) {
        assert.deepEqual(cameraAtTime(project, time, after), cameraAtTime(v1, time, before), `camera differs at ${time}s`);
    }
});

test('a project with no version number is read as version 1', () => {
    const { version, ...unnumbered } = structuredClone(v1);
    assert.equal(version, 1);
    assert.equal(parseProjectData(unnumbered).version, currentProjectVersion);
    assert.equal(parseProjectData(unnumbered).destinations.length, 3);
});

test('a saved centre survives save and load, a malformed one is dropped', () => {
    const data = structuredClone(v1);
    data.keyframes.sr.center = [103.9, 13.4];
    data.keyframes.bkk.center = ['x', 13];
    const project = parseProjectData(data);
    assert.deepEqual(project.keyframes.sr.center, [103.9, 13.4]);
    assert.equal('center' in project.keyframes.bkk, false);
    assert.deepEqual(parseProjectData(JSON.parse(JSON.stringify(project))), project);
});

test('resetting a scene restores the place view but keeps its timing', () => {
    const project = parseProjectData(structuredClone(v1));
    const current = { ...project.keyframes.sr, center: [104, 13.5] };
    const reset = resetSceneKeyframe(project.destinations, 1, current);
    assert.equal('center' in reset, false);
    assert.equal(reset.tilt, 0);
    assert.equal(reset.bearing, 0);
    assert.equal(reset.zoom, 12);
    assert.equal(reset.holdSeconds, current.holdSeconds);
    assert.equal(reset.flightSpeed, current.flightSpeed);
});
