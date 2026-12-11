import './support/resolve.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// V2 acceptance at the data level: "Use this view" on one scene changes that
// scene and nothing else, and one undo puts it back.
const { useStudioStore } = await import('../../resources/js/stores/studio-store.ts');
const { parseProjectData } = await import('../../resources/js/stores/project-data.ts');

const v1 = JSON.parse(readFileSync(new URL('./fixtures/project-v1.json', import.meta.url), 'utf8'));

function load() {
    useStudioStore.getState().loadProject(parseProjectData(structuredClone(v1)));
    return useStudioStore.getState();
}

test('Use this view changes only the chosen scene', () => {
    const before = load();
    useStudioStore.getState().setSceneView('sr', { center: [103.9, 13.5], zoom: 9.5, pitch: 55, bearing: 40 });
    const after = useStudioStore.getState();
    assert.deepEqual(after.keyframes.sr.center, [103.9, 13.5]);
    assert.equal(after.keyframes.sr.tilt, 55);
    assert.equal(after.keyframes.sr.bearing, 40);
    assert.equal(after.keyframes.sr.zoom, 9.5);
    // Timing is not part of a view.
    assert.equal(after.keyframes.sr.holdSeconds, before.keyframes.sr.holdSeconds);
    assert.equal(after.keyframes.sr.flightSpeed, before.keyframes.sr.flightSpeed);
    // Every other scene, the places, and the routes are untouched.
    assert.deepEqual(after.keyframes.pp, before.keyframes.pp);
    assert.deepEqual(after.keyframes.bkk, before.keyframes.bkk);
    assert.deepEqual(after.destinations, before.destinations);
    assert.deepEqual(after.routes, before.routes);
    assert.deepEqual(after.callouts, before.callouts);
});

test('one undo puts the scene back', () => {
    const before = load();
    useStudioStore.getState().setSceneView('sr', { center: [103.8552, 13.3671], zoom: 9, pitch: 10, bearing: 0 });
    assert.equal(useStudioStore.getState().canUndo, true);
    useStudioStore.getState().undo();
    assert.deepEqual(useStudioStore.getState().keyframes, before.keyframes);
});

test('a view centred on the place clears a stored centre', () => {
    load();
    const { setSceneView } = useStudioStore.getState();
    setSceneView('pp', { center: [105.2, 11.9], zoom: 10, pitch: 0, bearing: 0 });
    assert.ok(useStudioStore.getState().keyframes.pp.center);
    setSceneView('pp', { center: [104.9282, 11.5564], zoom: 10, pitch: 0, bearing: 0 });
    assert.equal('center' in useStudioStore.getState().keyframes.pp, false);
});

test('reset scene clears the custom view of that scene only', () => {
    load();
    const state = useStudioStore.getState();
    state.setSceneView('bkk', { center: [100.7, 13.9], zoom: 13, pitch: 50, bearing: 90 });
    state.setSceneView('sr', { center: [104, 13.5], zoom: 10, pitch: 30, bearing: 10 });
    useStudioStore.getState().resetScene('bkk');
    const after = useStudioStore.getState();
    assert.equal('center' in after.keyframes.bkk, false);
    assert.equal(after.keyframes.bkk.tilt, 0);
    assert.deepEqual(after.keyframes.sr.center, [104, 13.5]);
});
