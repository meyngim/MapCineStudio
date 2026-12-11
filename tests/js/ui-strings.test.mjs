import './support/resolve.mjs';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

// V7: the Khmer studio chrome. Every literal the chrome passes to t() must
// have a Khmer entry, so switching language never leaves a stray English
// word in a translated spot. Whether the Khmer is good needs a Khmer reader.
const { khmerStrings, translate } = await import('../../resources/js/data/ui-strings.ts');

const khmer = /[ក-៿]/;
const sources = [
    ...readdirSync('resources/js/components/mapcine/studio').filter((file) => file.endsWith('.tsx')).map((file) => `resources/js/components/mapcine/studio/${file}`),
    'resources/js/pages/studio.tsx',
];

function chromeLiterals() {
    const found = new Map();
    for (const file of sources) {
        const text = readFileSync(file, 'utf8');
        if (!text.includes('useUiText')) continue;
        // t('…'), and both branches of t(condition ? '…' : '…') and nested conditionals.
        for (const call of text.matchAll(/\bt\(([^()]*)\)/g)) {
            for (const literal of call[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) found.set(literal[1], file);
        }
        // Lists translated through a variable: tool labels and tips, guide
        // steps, panel titles.
        for (const entry of text.matchAll(/\b(?:label|tip): '((?:[^'\\]|\\.)*)'/g)) found.set(entry[1], file);
        const titles = text.match(/const panelTitles[^{]*\{([^}]*)\}/);
        for (const entry of titles?.[1].matchAll(/: '((?:[^'\\]|\\.)*)'/g) ?? []) found.set(entry[1], file);
    }
    return found;
}

test('every chrome text passed to t() has a Khmer translation', () => {
    const literals = chromeLiterals();
    assert.ok(literals.size >= 40, `found ${literals.size} chrome texts`);
    const missing = [...literals].filter(([text]) => !(text in khmerStrings)).map(([text, file]) => `${text} (${file})`);
    assert.deepEqual(missing, []);
});

test('every translation is written in Khmer script', () => {
    for (const [english, khmerText] of Object.entries(khmerStrings)) {
        assert.ok(khmerText.trim().length > 0, `${english} is empty`);
        assert.match(khmerText, khmer, `${english} → ${khmerText}`);
    }
});

test('English stays exactly as written, and unknown text falls back to English', () => {
    assert.equal(translate('en', 'Add place'), 'Add place');
    assert.equal(translate('km', 'Add place'), 'បន្ថែមទីកន្លែង');
    assert.equal(translate('km', 'Something new'), 'Something new');
});
