import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveShortcut, scrubTarget } from '../../resources/js/data/shortcuts.ts';

const key = (name, mods = {}) => ({ key: name, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...mods });

test('plain keys map to their actions', () => {
    assert.equal(resolveShortcut(key(' ')), 'togglePlay');
    assert.equal(resolveShortcut(key('ArrowLeft')), 'back');
    assert.equal(resolveShortcut(key('ArrowRight')), 'forward');
    assert.equal(resolveShortcut(key('Home')), 'toStart');
    assert.equal(resolveShortcut(key('End')), 'toEnd');
    assert.equal(resolveShortcut(key('s')), 'split');
    assert.equal(resolveShortcut(key('S')), 'split');
    assert.equal(resolveShortcut(key('Delete')), 'deleteStop');
    assert.equal(resolveShortcut(key('?', { shiftKey: true })), 'showShortcuts');
});

test('shift makes arrow scrubs bigger', () => {
    assert.equal(resolveShortcut(key('ArrowLeft', { shiftKey: true })), 'backBig');
    assert.equal(resolveShortcut(key('ArrowRight', { shiftKey: true })), 'forwardBig');
});

test('command, control and alt combinations are left to the browser and undo', () => {
    for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
        for (const name of [' ', 'ArrowLeft', 's', 'Delete', '?']) {
            assert.equal(resolveShortcut(key(name, { [mod]: true })), undefined, `${mod} + ${name}`);
        }
    }
});

test('unmapped keys and shift plus space or s do nothing', () => {
    assert.equal(resolveShortcut(key('a')), undefined);
    assert.equal(resolveShortcut(key('Enter')), undefined);
    assert.equal(resolveShortcut(key(' ', { shiftKey: true })), undefined);
    assert.equal(resolveShortcut(key('S', { shiftKey: true })), undefined);
});

test('scrubbing clamps to the project and rounds to hundredths', () => {
    assert.equal(scrubTarget('back', 0.4, 10), 0);
    assert.equal(scrubTarget('forward', 9.5, 10), 10);
    assert.equal(scrubTarget('forward', 2.345, 10), 3.35);
    assert.equal(scrubTarget('backBig', 7, 10), 2);
    assert.equal(scrubTarget('forwardBig', 7, 10), 10);
    assert.equal(scrubTarget('toStart', 6, 10), 0);
    assert.equal(scrubTarget('toEnd', 6, 10), 10);
    assert.equal(scrubTarget('split', 6, 10), undefined);
});
