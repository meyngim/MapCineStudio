import './support/resolve.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// V3 acceptance at the data level: reorder or resize a scene and its text
// stays with it; old saved projects open and look the same.
const { useStudioStore } = await import('../../resources/js/stores/studio-store.ts');
const { parseProjectData, collectProjectData } = await import('../../resources/js/stores/project-data.ts');
const { currentProjectVersion } = await import('../../resources/js/stores/project-migrations.ts');
const { buildTimeline } = await import('../../resources/js/data/timeline.ts');
const { anchorAt, resolveAnchor } = await import('../../resources/js/data/overlay-anchors.ts');

const v1 = JSON.parse(readFileSync(new URL('./fixtures/project-v1.json', import.meta.url), 'utf8'));
const store = () => useStudioStore.getState();
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} vs ${expected}`);

function load(data = v1) {
    store().loadProject(parseProjectData(structuredClone(data)));
}

function holdStart(sceneId) {
    return buildTimeline(store()).stops.find(({ destination }) => destination.id === sceneId).hold.start;
}

test('an old project gets anchors on load and every overlay keeps its exact times', () => {
    const project = parseProjectData(structuredClone(v1));
    assert.equal(project.version, currentProjectVersion);
    const timeline = buildTimeline(project);
    const raw = [...v1.callouts, ...v1.highlights];
    for (const item of [...project.callouts, ...project.highlights]) {
        const original = raw.find(({ id }) => id === item.id);
        assert.ok(item.anchor, `${item.id} has an anchor`);
        assert.equal(item.startSeconds, original.startSeconds, `${item.id} start unchanged`);
        assert.equal(item.endSeconds, original.endSeconds, `${item.id} end unchanged`);
        const resolved = resolveAnchor(timeline, item.anchor);
        near(resolved.startSeconds, original.startSeconds, `${item.id} anchor resolves to its start`);
        near(resolved.endSeconds, original.endSeconds, `${item.id} anchor resolves to its end`);
    }
});

test('anchors survive save and load unchanged', () => {
    const project = parseProjectData(structuredClone(v1));
    const saved = JSON.parse(JSON.stringify(collectProjectData(project)));
    assert.deepEqual(parseProjectData(saved), project);
});

test('reordering scenes moves the text with its scene', () => {
    load();
    const before = store().callouts.find(({ id }) => id === 'c1');
    const scene = before.anchor.sceneId;
    const offset = before.startSeconds - holdStart(scene);
    store().reorderStop(scene, 2);
    const after = store().callouts.find(({ id }) => id === 'c1');
    assert.notEqual(after.startSeconds, before.startSeconds, 'the text moved in time');
    near(after.startSeconds - holdStart(scene), offset, 'same place inside its scene');
    near(after.endSeconds - after.startSeconds, before.endSeconds - before.startSeconds, 'same length');
});

test('making a scene stay longer moves the later text and stretches whole-stay text', () => {
    load();
    const id = store().addCallout('sr');
    const whole = store().callouts.find((item) => item.id === id);
    assert.equal(whole.anchor.fit, 'stay');
    const later = store().callouts.find(({ id: itemId }) => itemId === 'c2');
    store().changeKeyframe('sr', { holdSeconds: store().keyframes.sr.holdSeconds + 2 });
    const stretched = store().callouts.find((item) => item.id === id);
    const sr = buildTimeline(store()).stops.find(({ destination }) => destination.id === 'sr');
    near(stretched.startSeconds, sr.hold.start, 'whole-stay text starts on arrival');
    near(stretched.endSeconds, sr.hold.end, 'whole-stay text ends when the stay ends');
    const moved = store().callouts.find(({ id: itemId }) => itemId === 'c2');
    if (later.anchor.sceneId !== 'sr') near(moved.startSeconds, later.startSeconds + 2, 'text in a later scene moves by the extra time');
});

test('deleting a scene keeps a highlight that belonged to it at the same time, on another scene', () => {
    load();
    const highlight = store().highlights[0];
    const scene = highlight.anchor.sceneId;
    store().destinationActions.remove(scene);
    const after = store().highlights[0];
    assert.ok(after, 'the highlight is kept');
    assert.notEqual(after.anchor.sceneId, scene);
    assert.ok(store().destinations.some(({ id }) => id === after.anchor.sceneId), 'anchored to a scene that exists');
});

test('dragging text to a new time re-anchors it to the scene playing then', () => {
    load();
    const total = buildTimeline(store()).total;
    store().calloutActions.change('c1', { startSeconds: 0.2, endSeconds: 1.2 });
    const after = store().callouts.find(({ id }) => id === 'c1');
    assert.equal(after.startSeconds, 0.2);
    assert.equal(after.anchor.sceneId, buildTimeline(store()).stops[0].destination.id);
    assert.ok(total > 0);
});

test('with narration, text keeps its time when scenes move (it follows the voice)', () => {
    load({ ...structuredClone(v1), narration: { filename: 'voice.mp3', duration: 20, markers: [] } });
    const before = store().callouts.map(({ id, startSeconds, endSeconds }) => ({ id, startSeconds, endSeconds }));
    store().reorderStop('sr', 2);
    assert.deepEqual(store().callouts.map(({ id, startSeconds, endSeconds }) => ({ id, startSeconds, endSeconds })), before);
});

test('duplicating a scene inserts a copy right after it with the same camera', () => {
    load();
    const newId = store().duplicateScene('pp');
    assert.ok(newId);
    const ids = store().destinations.map(({ id }) => id);
    assert.deepEqual(ids, ['pp', newId, 'sr', 'bkk']);
    assert.equal(store().keyframes[newId].tilt, store().keyframes.pp.tilt);
    // The original's route to Siem Reap now leaves from the copy, with its settings.
    const outgoing = store().routes.find(({ toId }) => toId === 'sr');
    assert.equal(outgoing.fromId, newId);
    assert.equal(outgoing.travelMode, 'Drive');
    store().undo();
    assert.deepEqual(store().destinations.map(({ id }) => id), ['pp', 'sr', 'bkk']);
});

test('overlay edges snap to the nearest scene edge only when close enough', async () => {
    const { sceneEdges, snapTo } = await import('../../resources/js/data/timeline.ts');
    const timeline = buildTimeline(parseProjectData(structuredClone(v1)));
    const edges = sceneEdges(timeline);
    const arrival = timeline.stops[1].hold.start;
    assert.ok(edges.includes(arrival));
    assert.equal(snapTo(arrival + 0.1, edges, 0.2), arrival);
    assert.equal(snapTo(arrival + 0.3, edges, 0.2), undefined);
    assert.equal(new Set(edges).size, edges.length, 'no duplicate edges');
});

test('an anchor picks the scene playing at the start time and notices whole-stay text', () => {
    const timeline = buildTimeline(parseProjectData(structuredClone(v1)));
    const second = timeline.stops[1];
    assert.equal(anchorAt(timeline, second.hold.start, second.hold.end).fit, 'stay');
    assert.equal(anchorAt(timeline, second.hold.start, second.hold.end).sceneId, 'sr');
    assert.equal(anchorAt(timeline, timeline.total + 5, timeline.total + 6).sceneId, 'bkk');
    assert.equal(anchorAt({ stops: [] }, 1, 2), undefined);
});
