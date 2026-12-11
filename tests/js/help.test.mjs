import './support/resolve.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// V7: undo notices and in-app help.
const { removalNotice } = await import('../../resources/js/data/undo-notice.ts');
const { toolHelp, helpFor } = await import('../../resources/js/data/help.ts');

const empty = { destinations: [], highlights: [], callouts: [], customPins: [], flowArrows: [] };
const lisbon = { id: 'lisbon', name: 'Lisbon' };
const porto = { id: 'porto', name: 'Porto' };

test('a removal notice names what went, and nothing else counts', () => {
    const before = { ...empty, destinations: [lisbon, porto], callouts: [{ id: 'c1', text: 'Day 1 · Old town' }] };
    assert.equal(removalNotice(before, before), undefined);
    assert.equal(removalNotice(before, { ...before, destinations: [porto] }), 'Removed place “Lisbon”');
    assert.equal(removalNotice(before, { ...before, callouts: [] }), 'Removed text “Day 1 · Old town”');
    assert.equal(removalNotice(before, { ...before, destinations: [porto], callouts: [] }), 'Removed place “Lisbon” and what was on it');
    assert.equal(removalNotice(before, { ...before, destinations: [] }), 'Removed 2 places');
    // Adding or renaming is not a removal.
    assert.equal(removalNotice(before, { ...before, destinations: [{ ...lisbon, name: 'Lisboa' }, porto, { id: 'x', name: 'X' }] }), undefined);
    // Long names are shortened; nameless items still read well.
    assert.equal(removalNotice({ ...empty, customPins: [{ id: 'p', label: 'A very long pin label that goes on and on' }] }, empty), 'Removed pin “A very long pin label that…”');
    assert.equal(removalNotice({ ...empty, highlights: [{ id: 'h', name: '' }] }, empty), 'Removed a highlight');
});

test('help covers every tool, and every tool except Add place has a first-time tip', () => {
    const toolbar = readFileSync('resources/js/components/mapcine/studio/StudioToolbar.tsx', 'utf8');
    const tools = [...toolbar.matchAll(/\{ id: '(\w+)', label:/g)].map((match) => match[1]);
    assert.equal(tools.length, 8);
    assert.deepEqual(toolHelp.map(({ tool }) => tool).sort(), [...tools].sort());
    for (const tool of tools) {
        const help = helpFor(tool);
        assert.ok(help.how.length > 40, `${tool} has a how-to`);
        if (tool !== 'place') assert.ok(help.tip && help.tip.length < 160, `${tool} has a short tip`);
    }
});
