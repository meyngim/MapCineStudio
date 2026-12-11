import './support/resolve.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

// V6: export planning — destination presets, the frame schedule, time left.
const { destinationPresets, presetForAspect, frameCount, frameTime, timeLeft, posterTime, videoCodecs } = await import('../../resources/js/data/export-plan.ts');
const { aspectRatios } = await import('../../resources/js/data/map.ts');
const { videoDimensions } = await import('../../resources/js/data/video-frame.ts');

test('every destination preset maps to a studio shape and a full-HD size', () => {
    assert.deepEqual(destinationPresets.map((preset) => preset.aspect).sort(), aspectRatios.map((aspect) => aspect.label).sort());
    const sizes = Object.fromEntries(destinationPresets.map((preset) => {
        const aspect = aspectRatios.find((item) => item.label === preset.aspect);
        const size = videoDimensions(aspect, preset.quality);
        return [preset.id, `${size.width}x${size.height}`];
    }));
    assert.deepEqual(sizes, { youtube: '1920x1080', vertical: '1080x1920', feed: '1080x1350', square: '1080x1080' });
    assert.equal(presetForAspect('9:16').id, 'vertical');
    // The vertical apps cover the top, bottom and right edge with their own buttons.
    const vertical = presetForAspect('9:16').covered;
    assert.ok(vertical.top > 0 && vertical.bottom > 0 && vertical.right > 0);
});

test('the frame schedule covers the whole video, ends on its last moment, and never goes past it', () => {
    for (const [total, fps] of [[6.1333, 30], [30, 30], [30, 60], [0.5, 30], [12.34, 60]]) {
        const count = frameCount(total, fps);
        assert.equal(frameTime(0, fps, total), 0);
        const last = frameTime(count - 1, fps, total);
        assert.ok(Math.abs(last - total) <= 1 / fps / 2 + 1e-9, `last frame ${last} near the end ${total}`);
        for (let index = 1; index < count; index++) {
            const step = frameTime(index, fps, total) - frameTime(index - 1, fps, total);
            assert.ok(step > 0 && step <= 1 / fps + 1e-9, `even steps at ${index}`);
        }
    }
    assert.equal(frameCount(30, 30), 901);
    assert.equal(frameCount(0, 30), 1);
});

test('time left is only estimated once there is enough to go on', () => {
    assert.equal(timeLeft(2, 100, 1000), undefined);
    assert.equal(timeLeft(10, 100, 5000), 45);
    assert.equal(timeLeft(100, 100, 5000), 0);
});

test('the cover picture comes from just after the title card, or a third of the way in', () => {
    assert.equal(posterTime(30, 3), 3.6);
    assert.equal(posterTime(30), 10);
    assert.equal(posterTime(2, 3), 2);
});

test('the encoder tries a profile that fits 1080 × 1920 first', () => {
    // avc1.PPCCLL: level 0x2a = 4.2, enough for 1080p at 60 fps.
    assert.equal(videoCodecs[0].slice(-2), '2a');
    assert.ok(videoCodecs.some((codec) => codec.startsWith('avc1.42')), 'a baseline profile fallback');
});
