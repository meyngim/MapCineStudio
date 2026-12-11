import './support/resolve.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// V4 story elements: project version 4, the shared painter (cards, captions,
// logo, transitions), code-made music and its volume curve, and the brand kit.
const { parseProjectData, collectProjectData } = await import('../../resources/js/stores/project-data.ts');
const { currentProjectVersion } = await import('../../resources/js/stores/project-migrations.ts');
const { useStudioStore } = await import('../../resources/js/stores/studio-store.ts');
const { buildTimeline } = await import('../../resources/js/data/timeline.ts');
const paint = await import('../../resources/js/data/story-paint.ts');
const music = await import('../../resources/js/data/music.ts');
const styles = await import('../../resources/js/data/story-styles.ts');
const { applyBrandKit, brandKitFrom } = await import('../../resources/js/stores/brand-kit.ts');

const v1 = JSON.parse(readFileSync(new URL('./fixtures/project-v1.json', import.meta.url), 'utf8'));
const v3 = JSON.parse(readFileSync(new URL('./fixtures/project-v3.json', import.meta.url), 'utf8'));

// A canvas stand-in: records nothing, measures text as 0.55 em per character.
function fakeContext() {
    const ctx = {
        font: '16px Inter', fillStyle: '', strokeStyle: '', globalAlpha: 1, textAlign: 'left', textBaseline: 'top', letterSpacing: '0px',
        shadowColor: '', shadowBlur: 0, shadowOffsetY: 0, lineWidth: 1, lineJoin: 'miter',
        measureText(text) { return { width: text.length * Number(/(\d+)px/.exec(this.font)?.[1] ?? 16) * 0.55 }; },
    };
    for (const name of ['save', 'restore', 'fillRect', 'fillText', 'beginPath', 'moveTo', 'arcTo', 'closePath', 'fill', 'stroke', 'translate', 'scale', 'drawImage']) ctx[name] = () => {};
    return ctx;
}

const fullStory = () => ({
    ...styles.defaultStory(),
    titleCard: { ...styles.defaultCard('title', 'Cambodia'), subtitle: 'Seven days', style: 'ribbon', font: 'playfair' },
    endCard: styles.defaultCard('end', 'Cambodia'),
    logo: { src: 'data:image/png;base64,AAAA', x: 0.9, y: 0.1, width: 0.14, opacity: 0.8 },
    music: { track: 'journey', volume: 0.5, fadeSeconds: 2, duck: true },
    transition: 'fade', transitionColor: '#112233', font: 'sora', accent: '#ff5500',
});

test('a version 3 project opens unchanged as version 4, with no story elements', () => {
    const fromV3 = parseProjectData(structuredClone(v3));
    const fromV1 = parseProjectData(structuredClone(v1));
    assert.equal(currentProjectVersion, 4);
    assert.equal(fromV3.version, 4);
    assert.equal(fromV3.story, undefined);
    assert.ok(fromV3.callouts.every((item) => item.preset === undefined && item.entrance === undefined));
    const { version: _a, ...a } = fromV3;
    const { version: _b, ...b } = collectProjectData(fromV1);
    assert.deepEqual(a, b);
    assert.ok(!JSON.stringify(collectProjectData(fromV3)).includes('"story"'), 'nothing new is written for an old project');
});

test('story elements, caption styles and new pin types save and load back the same', () => {
    const data = parseProjectData(structuredClone(v3));
    data.story = fullStory();
    data.callouts[0] = { ...data.callouts[0], preset: 'lower-third', entrance: 'pop' };
    data.customPins = [{ id: 'p', lng: 1, lat: 2, type: 'coffee', label: '', color: '#123456' }];
    const again = parseProjectData(JSON.parse(JSON.stringify(collectProjectData(data))));
    assert.deepEqual(again.story, data.story);
    assert.equal(again.callouts[0].preset, 'lower-third');
    assert.equal(again.callouts[0].entrance, 'pop');
    assert.equal(again.customPins[0].type, 'coffee');
});

test('bad story values fall back instead of breaking the studio', () => {
    const data = parseProjectData({
        ...structuredClone(v3),
        story: {
            titleCard: { title: 'Hi', style: 'nope', font: 'comic', color: 'red', seconds: 99, size: 'huge' },
            logo: { src: 'javascript:alert(1)' },
            music: { track: 'rock' },
            transition: 'spin', accent: 12,
        },
        customPins: [{ id: 'x', lng: 0, lat: 0, type: 'dragon', label: '', color: '#fff' }],
        callouts: [{ id: 'c', destinationId: 'pp', text: 'a', kind: 'label', preset: 'banner', entrance: 'spin', startSeconds: 0, endSeconds: 1 }],
    });
    const card = data.story.titleCard;
    assert.equal(card.style, 'classic');
    assert.equal(card.font, undefined);
    assert.equal(card.color, '#ffffff');
    assert.equal(card.seconds, 10);
    assert.equal(card.size, 'medium');
    assert.equal(data.story.logo, undefined, 'only image data URLs are kept as a logo');
    assert.equal(data.story.music, undefined);
    assert.equal(data.story.transition, 'none');
    assert.equal(data.story.accent, '#14b8a6');
    assert.equal(data.customPins[0].type, 'place');
    assert.equal(data.callouts[0].preset, undefined);
    assert.equal(data.callouts[0].entrance, undefined);
});

test('elements fade in, hold, and fade out at the right moments', () => {
    assert.equal(paint.entranceAt('fade', 0.9, 1, 4).alpha, 0);
    assert.ok(paint.entranceAt('fade', 1.1, 1, 4).alpha > 0 && paint.entranceAt('fade', 1.1, 1, 4).alpha < 1);
    assert.equal(paint.entranceAt('fade', 2, 1, 4).alpha, 1);
    assert.ok(paint.entranceAt('fade', 3.9, 1, 4).alpha < 0.5);
    assert.equal(paint.entranceAt('none', 1, 1, 4).alpha, 1);
    assert.ok(paint.entranceAt('rise', 1.1, 1, 4).rise > 0);
    assert.ok(paint.entranceAt('pop', 1.05, 1, 4).scale < 1);
    assert.equal(paint.entranceAt('pop', 2, 1, 4).scale, 1);
});

test('title and end cards show at the start and end, and both fit in a short video', () => {
    const story = fullStory();
    assert.deepEqual(paint.cardWindows(story, 20), { title: { start: 0, end: 3 }, end: { start: 17, end: 20 } });
    const short = paint.cardWindows(story, 4);
    assert.equal(short.title.end, 3);
    assert.equal(short.end.start, 3, 'the end card waits for the title card');
    assert.deepEqual(paint.cardWindows({ ...story, titleCard: { ...story.titleCard, enabled: false } }, 20).title, undefined);
});

test('the painter draws each element only when it should, inside the safe area', () => {
    const timeline = buildTimeline(parseProjectData(structuredClone(v3)));
    const story = fullStory();
    const captions = [{ id: 'cap', text: 'Angkor Wat at sunrise', preset: 'lower-third', entrance: 'fade', start: 6, end: 9, place: 'Siem Reap' },
        { id: 'big', text: '$2.4B', preset: 'big-number', entrance: 'pop', start: 6, end: 9, place: 'Trade' }];
    const logo = { width: 200, height: 100 };
    const frame = (time) => ({ width: 1920, height: 1080, time, total: timeline.total, story, captions, sceneStarts: paint.sceneStarts(timeline.stops), logo });
    const at = (time) => paint.paintStory(fakeContext(), frame(time));
    const ids = (time) => at(time).map(({ id }) => id);

    assert.ok(ids(1.5).includes('title'));
    assert.ok(!ids(0).includes('title'), 'while playing, the title is still fading in at 0');
    assert.ok(paint.paintStory(fakeContext(), { ...frame(0), still: true }).some(({ id, alpha }) => id === 'title' && alpha === 1), 'a paused preview shows it settled');
    assert.ok(!ids(5).includes('title'));
    assert.ok(ids(timeline.total - 0.5).includes('end'));
    assert.ok(ids(7.5).includes('cap') && ids(7.5).includes('big'));
    assert.ok(!ids(10).includes('cap'));
    assert.ok(ids(5).includes('logo'), 'the logo shows the whole time');

    const safe = paint.safeArea(1920, 1080);
    for (const item of at(7.5).filter(({ kind }) => kind === 'caption')) {
        const { x, y, width, height } = item.rect;
        assert.ok(x >= safe.x - 1 && y >= safe.y - 1 && x + width <= safe.x + safe.width + 1 && y + height <= safe.y + safe.height + 1, `${item.id} is inside the safe area`);
    }
    const logoRect = at(5).find(({ id }) => id === 'logo').rect;
    assert.ok(logoRect.x + logoRect.width <= 1920 && logoRect.y >= 0);
    assert.equal(Math.round(logoRect.width), Math.round(1920 * 0.14));

    const start = paint.sceneStarts(timeline.stops)[0];
    const fade = at(start).find(({ kind }) => kind === 'transition');
    assert.ok(fade && fade.alpha > 0.95, 'the fade is darkest exactly when the scene starts');
    assert.equal(at(start + 2).find(({ kind }) => kind === 'transition'), undefined);
    assert.equal(paint.transitionAt({ ...story, transition: 'none' }, [start], start), undefined);
});

test('only on-screen caption styles become captions; location tags stay on the map', () => {
    const blocks = [
        { item: { id: 'a', destinationId: 'pp', text: 'tag', kind: 'label' }, start: 0, end: 1 },
        { item: { id: 'b', destinationId: 'pp', text: 'lower', kind: 'label', preset: 'lower-third' }, start: 0, end: 1 },
    ];
    const captions = paint.storyCaptions(blocks, [{ id: 'pp', name: 'Phnom Penh' }]);
    assert.deepEqual(captions.map(({ id, place, entrance }) => [id, place, entrance]), [['b', 'Phnom Penh', 'fade']]);
});

test('long text wraps into lines that fit', () => {
    const measure = (text) => text.length * 10;
    assert.deepEqual(paint.wrapText(measure, 'one two three four', 100), ['one two', 'three four']);
    assert.deepEqual(paint.wrapText(measure, 'one two three four', 90), ['one two', 'three', 'four']);
    assert.deepEqual(paint.wrapText(measure, 'a b c d e f g h', 30, 2), ['a b', 'c d…']);
});

test('code-made music is the same every time, fills the video, and differs per track', () => {
    const first = music.musicNotes('journey', 20);
    assert.deepEqual(first, music.musicNotes('journey', 20));
    assert.notDeepEqual(first, music.musicNotes('calm', 20));
    const last = Math.max(...first.map(({ time }) => time));
    assert.ok(last > 20 - 60 / 96 * 4, 'notes reach the last bar');
    assert.ok(first.every(({ midi, voice }) => voice === 'hat' || voice === 'kick' || (midi >= 24 && midi <= 96)));
    assert.deepEqual(music.musicNotes('upload', 20), []);
    for (const { id } of music.musicTracks) assert.ok(music.musicNotes(id, 10).length > 10, `${id} has notes`);
});

test('music fades in and out and dips under the narration', () => {
    const settings = { track: 'journey', volume: 0.8, fadeSeconds: 2, duck: true };
    const ducks = [{ start: 5, end: 8 }];
    assert.equal(music.musicGainAt(0, 20, settings, ducks), 0);
    assert.ok(Math.abs(music.musicGainAt(1, 20, settings, ducks) - 0.4) < 1e-9);
    assert.equal(music.musicGainAt(12, 20, settings, ducks), 0.8);
    assert.ok(Math.abs(music.musicGainAt(6.5, 20, settings, ducks) - 0.8 * music.duckLevel) < 1e-9);
    assert.equal(music.musicGainAt(6.5, 20, { ...settings, duck: false }, ducks), 0.8);
    assert.equal(music.musicGainAt(20, 20, settings, ducks), 0);
    const curve = music.musicGainCurve(0, 20, settings, ducks);
    assert.equal(curve.length, 401);
});

test('speech in the narration becomes dip windows, with short pauses bridged', () => {
    const peaks = new Float32Array(100);
    peaks.fill(0.5, 10, 20);
    peaks.fill(0.5, 22, 30);
    peaks.fill(0.5, 70, 80);
    const windows = music.duckWindows(peaks, 10);
    assert.equal(windows.length, 2);
    assert.ok(windows[0].start < 1 && windows[0].end > 3);
    assert.ok(windows[1].start < 7 && windows[1].end > 8);
    assert.deepEqual(music.duckWindows(new Float32Array(10), 10), []);
});

test('a brand kit applies colours, font and logo but keeps card text', () => {
    const story = { ...styles.defaultStory(), titleCard: { ...styles.defaultCard('title', 'Trip'), title: 'My words' } };
    const kit = { accent: '#ff0000', text: '#00ff00', background: '#0000ff', font: 'moul', logo: { src: 'data:image/png;base64,AA', x: 0.1, y: 0.1, width: 0.2 } };
    const branded = applyBrandKit(story, kit, 'Trip');
    assert.equal(branded.accent, '#ff0000');
    assert.equal(branded.font, 'moul');
    assert.equal(branded.titleCard.title, 'My words');
    assert.equal(branded.titleCard.color, '#00ff00');
    assert.equal(branded.endCard.backgroundColor, '#0000ff');
    assert.equal(branded.logo.src, kit.logo.src);
    assert.equal(branded.logo.opacity, 1);
    assert.deepEqual(brandKitFrom(branded), kit);
});

test('story edits are one undo step, and undo can remove them entirely', () => {
    const store = () => useStudioStore.getState();
    store().loadProject(parseProjectData(structuredClone(v3)));
    assert.equal(store().story, undefined);
    store().changeStory((story) => ({ ...story, transition: 'wipe' }));
    assert.equal(store().story.transition, 'wipe');
    store().changeStory((story) => ({ ...story, accent: '#000001' }), 'accent');
    store().changeStory((story) => ({ ...story, accent: '#000002' }), 'accent');
    store().undo();
    assert.equal(store().story.accent, styles.defaultStory().accent, 'continuous colour drags undo together');
    store().undo();
    assert.equal(store().story, undefined);
});
