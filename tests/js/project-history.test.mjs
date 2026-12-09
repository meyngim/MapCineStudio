import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectHistory, snapshotProject } from '../../resources/js/stores/project-history.ts';

const frame = (title, fields = {}) => ({
    title, destinations: [], routes: [], keyframes: {}, earthZoomOpening: false,
    highlights: [], callouts: [], flowArrows: [], customPins: [],
    themeSettings: { selectedId: 'dark', customThemes: [], layers: {}, language: 'en' }, ...fields,
});

test('undo and redo restore past and future map revisions', () => {
    const history = createProjectHistory();
    const initial = frame('Draft');
    const edited = frame('Draft', { destinations: [{ id: 'p', name: 'Poipet' }] });
    assert.equal(history.record(initial, edited), true);
    assert.deepEqual(history.status(), { canUndo: true, canRedo: false });
    assert.strictEqual(history.undo(edited), initial);
    assert.deepEqual(history.status(), { canUndo: false, canRedo: true });
    assert.strictEqual(history.redo(initial), edited);
});

test('groups a continuous edit but ends the group when the gesture ends', () => {
    const history = createProjectHistory();
    const a = frame('Map');
    const b = frame('MapC');
    const c = frame('MapCine');
    const d = frame('MapCine Studio');
    history.record(a, b, 'title', 1000);
    history.record(b, c, 'title', 1100);
    history.endGroup();
    history.record(c, d, 'title', 1200);
    assert.strictEqual(history.undo(d), c);
    assert.strictEqual(history.undo(c), a);
});

test('no-op and navigation do not become edits; new edits drop the redo branch', () => {
    const history = createProjectHistory();
    const a = frame('A');
    const b = frame('B');
    assert.equal(history.record(a, frame('A')), false);
    history.record(a, b);
    history.undo(b);
    assert.equal(history.status().canRedo, true);
    history.record(a, frame('C'));
    assert.equal(history.status().canRedo, false);
    history.reset();
    assert.deepEqual(history.status(), { canUndo: false, canRedo: false });
});

test('leaves separately managed audio and editor selection outside snapshots', () => {
    const history = createProjectHistory();
    const before = frame('A', { narration: { filename: 'one.mp3' }, selectedStopId: 'one' });
    const after = frame('A', { narration: { filename: 'two.mp3' }, selectedStopId: 'two' });
    assert.equal(history.record(snapshotProject(before), snapshotProject(after)), false);
    assert.equal('narration' in snapshotProject(before), false);
    assert.equal('selectedStopId' in snapshotProject(before), false);
});

test('keeps a reverse-geocoded name when redoing the original add', () => {
    const history = createProjectHistory();
    const a = frame('A');
    const b = frame('A', { destinations: [{ id: 'p', name: '13° 102°' }] });
    history.record(a, b);
    history.undo(b);
    history.resolveName('p', 'Poipet');
    assert.equal(history.redo(a).destinations[0].name, 'Poipet');
    assert.equal(history.undo(b).destinations.length, 0);
});
