import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// The browser build maps "@/…" to resources/js; use the same alias in native Node tests.
registerHooks({ resolve(specifier, context, next) {
    return next(specifier.startsWith('@/') ? new URL(`../../resources/js/${specifier.slice(2)}.ts`, import.meta.url).href : specifier, context);
} });

const { collectProjectData, emptyProjectData, parseProjectData } = await import('../../resources/js/stores/project-data.ts');
const { templates } = await import('../../resources/js/data/templates.ts');
const { buildTimeline, visibleAt } = await import('../../resources/js/data/timeline.ts');

test('anything that is not an object parses to an empty project', () => {
    for (const value of [undefined, null, 'text', 42, [], true]) {
        assert.deepEqual(parseProjectData(value), emptyProjectData());
    }
});

test('an empty object parses to a valid empty project', () => {
    const project = parseProjectData({});
    assert.equal(project.version, emptyProjectData().version);
    assert.equal(project.title, 'Untitled map');
    assert.deepEqual(project.destinations, []);
    assert.deepEqual(project.highlights, []);
    assert.equal(project.narration, undefined);
});

test('a blank or non-string title falls back to the default title', () => {
    assert.equal(parseProjectData({ title: '' }).title, 'Untitled map');
    assert.equal(parseProjectData({ title: 7 }).title, 'Untitled map');
    assert.equal(parseProjectData({ title: 'Trip' }).title, 'Trip');
});

test('narration drops markers that have no numeric time and rejects a bad duration', () => {
    const good = parseProjectData({ narration: { filename: 'a.mp3', duration: 12, markers: [{ time: 1, label: 'one' }, { time: 'x' }, null, { time: 3 }] } });
    assert.equal(good.narration.filename, 'a.mp3');
    assert.deepEqual(good.narration.markers.map(({ time }) => time), [1, 3]);
    assert.equal(parseProjectData({ narration: { filename: 'a.mp3', duration: 'long' } }).narration, undefined);
    assert.equal(parseProjectData({ narration: { duration: 5 } }).narration, undefined);
});

test('malformed lists do not throw and do not leak bad entries', () => {
    const project = parseProjectData({
        destinations: 'nope', routes: { a: 1 }, highlights: [null, 5], callouts: 'x', flowArrows: [[]], customPins: 3,
    });
    assert.deepEqual(project.destinations, []);
    assert.deepEqual(project.routes, []);
    assert.deepEqual(project.highlights, []);
    assert.deepEqual(project.callouts, []);
    assert.deepEqual(project.flowArrows, []);
    assert.deepEqual(project.customPins, []);
});

test('an unknown theme id and language fall back to safe defaults', () => {
    const { themeSettings } = parseProjectData({ themeSettings: { selectedId: 'does-not-exist', language: 'fr' } });
    assert.equal(themeSettings.language, 'en');
    assert.equal(typeof themeSettings.selectedId, 'string');
});

test('every bundled template parses back to the same project', () => {
    assert.ok(templates.length >= 5);
    for (const { id, project } of templates) {
        const reparsed = parseProjectData(JSON.parse(JSON.stringify(project)));
        assert.deepEqual(reparsed, project, `template ${id} changed when saved and loaded`);
    }
});

test('every bundled template builds a timeline with stops and a positive length', () => {
    for (const { id, project } of templates) {
        const timeline = buildTimeline(project);
        assert.equal(timeline.stops.length, project.destinations.length, `template ${id} stop count`);
        assert.ok(timeline.total > 0, `template ${id} has no duration`);
        assert.ok(Number.isFinite(timeline.total), `template ${id} duration is not finite`);
    }
});

test('overlays in bundled templates sit inside the timeline and have a valid window', () => {
    for (const { id, project } of templates) {
        const { total } = buildTimeline(project);
        for (const item of [...project.callouts, ...project.highlights]) {
            assert.ok(item.startSeconds >= 0 && item.endSeconds >= item.startSeconds, `template ${id}: bad window on ${item.id}`);
            assert.ok(item.startSeconds <= total, `template ${id}: ${item.id} starts after the video ends`);
        }
    }
});

test('collectProjectData keeps editor-only state out of the saved project', () => {
    const state = { ...emptyProjectData(), activeTool: 'camera', selectedStopId: 'x', saveStatus: 'saved' };
    const saved = collectProjectData(state);
    assert.deepEqual(Object.keys(saved).sort(), Object.keys(emptyProjectData()).sort());
    assert.equal('activeTool' in saved, false);
});

test('visibleAt includes the start and excludes the end', () => {
    assert.equal(visibleAt({ start: 1, end: 2 }, 1), true);
    assert.equal(visibleAt({ start: 1, end: 2 }, 1.99), true);
    assert.equal(visibleAt({ start: 1, end: 2 }, 2), false);
    assert.equal(visibleAt({ start: 1, end: 2 }, 0.99), false);
});
