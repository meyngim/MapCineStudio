import './support/resolve.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

// V5: the template gallery and "Make it yours".
const { templates } = await import('../../resources/js/data/templates.ts');
const { templateCategories } = await import('../../resources/js/data/template-library.ts');
const { swapStop, renameIn } = await import('../../resources/js/data/template-swap.ts');
const { parseProjectData, collectProjectData } = await import('../../resources/js/stores/project-data.ts');
const { buildTimeline } = await import('../../resources/js/data/timeline.ts');
const { resolveAnchor } = await import('../../resources/js/data/overlay-anchors.ts');
const { useStudioStore } = await import('../../resources/js/stores/studio-store.ts');

const byId = (id) => structuredClone(templates.find((template) => template.id === id).project);

test('there are at least 15 templates, every category has two or more, and ids are unique', () => {
    assert.ok(templates.length >= 15, `${templates.length} templates`);
    assert.equal(new Set(templates.map(({ id }) => id)).size, templates.length);
    for (const category of templateCategories) {
        assert.ok(templates.filter((template) => template.category === category).length >= 2, `${category} has at least two`);
    }
});

test('every template is a complete project that saves and loads back the same', () => {
    for (const { id, project } of templates) {
        const timeline = buildTimeline(project);
        assert.ok(project.destinations.length >= 1 && timeline.total > 0, `${id} plays`);
        const ids = new Set(project.destinations.map((stop) => stop.id));
        assert.ok(project.routes.every(({ fromId, toId }) => ids.has(fromId) && ids.has(toId)), `${id} routes join its places`);
        for (const item of [...project.callouts, ...project.highlights]) {
            if (!item.anchor) continue;
            const resolved = resolveAnchor(timeline, item.anchor);
            assert.ok(resolved && Math.abs(resolved.startSeconds - item.startSeconds) < 1e-6, `${id}/${item.id} anchor matches its time`);
        }
        const again = parseProjectData(JSON.parse(JSON.stringify(collectProjectData(project))));
        assert.deepEqual(collectProjectData(again), collectProjectData(project), `${id} round-trips`);
    }
});

test('names in text are replaced, including the UPPERCASE form', () => {
    assert.equal(renameIn('Breaking: MANILA floods, Manila waits', 'Manila', 'Hanoi'), 'Breaking: HANOI floods, Hanoi waits');
    assert.equal(renameIn('Nothing here', 'Manila', 'Hanoi'), 'Nothing here');
});

test('replacing a place moves it, renames its text, and moves its ring, keeping its scene and timing', () => {
    const project = byId('breaking-news');
    const [stop] = project.destinations;
    const before = buildTimeline(project);
    const next = { ...project, ...swapStop(project, stop.id, { name: 'Hanoi', lng: 105.8342, lat: 21.0278 }) };
    assert.equal(next.destinations[0].id, stop.id, 'same scene id');
    assert.equal(next.destinations[0].name, 'Hanoi');
    assert.equal(next.story.titleCard.subtitle, 'Hanoi, Philippines');
    const ring = next.highlights[0];
    assert.ok(Math.abs(ring.center[0] - 105.8342) < 1e-9 && Math.abs(ring.center[1] - 21.0278) < 1e-9, 'the ring moved with the place');
    assert.ok(Math.abs(ring.geojson.geometry.coordinates[0][0][1] - 21.0278) < 1, 'its shape was redrawn there');
    assert.deepEqual(next.keyframes, project.keyframes, 'the camera style is kept');
    assert.equal(next.callouts[0].startSeconds, project.callouts[0].startSeconds);
    assert.equal(buildTimeline(next).stops.length, before.stops.length);
});

test('pins follow the place they belong to and stay put for the others', () => {
    const project = byId('property-tour');
    const home = project.customPins.find(({ type }) => type === 'home');
    const school = project.customPins.find(({ type }) => type === 'school');
    const next = { ...project, ...swapStop(project, project.destinations[0].id, { name: 'Villa', lng: 100.5, lat: 13.75 }) };
    const movedHome = next.customPins.find(({ id }) => id === home.id);
    const keptSchool = next.customPins.find(({ id }) => id === school.id);
    assert.ok(Math.abs(movedHome.lng - 100.5) < 1e-9 && Math.abs(movedHome.lat - 13.75) < 1e-9);
    assert.deepEqual(keptSchool, school);
});

test('a loaded template opens Make it yours; each swap is one undo step', () => {
    const store = () => useStudioStore.getState();
    store().loadTemplate('city-break');
    assert.deepEqual(store().makeItYours, { templateId: 'city-break', swapped: [] });
    const first = store().destinations[0];
    store().swapStop(first.id, { name: 'Porto', lng: -8.6291, lat: 41.1579 });
    assert.equal(store().destinations[0].name, 'Porto');
    assert.deepEqual(store().makeItYours.swapped, [first.id]);
    store().undo();
    assert.equal(store().destinations[0].name, first.name);
    store().finishMakeItYours();
    assert.equal(store().makeItYours, undefined);
    store().loadTemplate('city-break');
    store().loadProject(parseProjectData({}));
    assert.equal(store().makeItYours, undefined, 'opening another project closes it');
});

test('templates have smart flight arcs, alive hold motion, close city flyover framing, and Poipet narration timing', () => {
    for (const { id, project } of templates) {
        const timeline = buildTimeline(project);
        if (project.destinations.length > 1) {
            for (const stop of timeline.stops.slice(1)) {
                assert.ok(stop.flight?.arc, `${id}/${stop.destination.id} has smart flight arc`);
            }
        }
        for (const stop of timeline.stops) {
            assert.notEqual(stop.hold.motion, 'none', `${id}/${stop.destination.id} has alive hold motion`);
        }
    }

    const flyover = byId('city-flyover');
    for (const stop of flyover.destinations) {
        const keyframe = flyover.keyframes[stop.id];
        assert.ok(keyframe.zoom >= 14, `city-flyover/${stop.id} preserves close zoom`);
        assert.ok(keyframe.tilt >= 45, `city-flyover/${stop.id} preserves 3D tilt`);
    }

    assert.ok(Math.abs(buildTimeline(byId('poipet-insider')).total - 35.3) < 0.05);
});
