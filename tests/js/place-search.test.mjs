import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { combinePlaces, coordinateResult, searchLocalPlaces } from '../../resources/js/data/place-search.ts';

test('coordinates accept latitude, longitude and compass directions', () => {
    assert.deepEqual(coordinateResult('11.5564, 104.9282').geometry.coordinates, [104.9282, 11.5564]);
    assert.deepEqual(coordinateResult('33.86° S 151.20° E').geometry.coordinates, [151.2, -33.86]);
    assert.deepEqual(coordinateResult('-0.25, -78.5').geometry.coordinates, [-78.5, -0.25]);
    assert.equal(coordinateResult('91, 181'), 'invalid');
    assert.equal(coordinateResult('Phnom Penh'), undefined);
});

test('bundled data finds worldwide places without a live geocoder', async (context) => {
    const data = await readFile(new URL('../../public/place-index/world.json', import.meta.url));
    context.mock.method(globalThis, 'fetch', async (url) => {
        assert.equal(url, '/place-index/world.json');
        return new Response(data);
    });
    for (const [query, expected, type] of [
        ['Cambodia', 'Cambodia', 'country'],
        ['Bangkok', 'Bangkok', 'city'],
        ['sao paulo', 'São Paulo', 'city'],
        ['California', 'California', 'state'],
        ['BKK', 'Suvarnabhumi Airport', 'airport'],
    ]) {
        assert.ok((await searchLocalPlaces(query)).some(({ properties }) => properties.name === expected && properties.type === type), query);
    }
    assert.deepEqual(await searchLocalPlaces('zzqxxqzxx'), []);
});

test('combining search results removes duplicate provider hits but keeps similarly named places', () => {
    const place = (lng, type) => ({ geometry: { coordinates: [lng, 12] }, properties: { name: 'Sample', country: 'Cambodia', type } });
    assert.deepEqual(combinePlaces('Sample', [place(104, 'city')], [place(104.01, 'city'), place(104, 'state'), place(101, 'city')]),
        [place(104, 'city'), place(104, 'state'), place(101, 'city')]);
});
