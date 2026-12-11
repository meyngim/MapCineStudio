#!/usr/bin/env python3
"""Build the browser's fallback place index from Natural Earth v5.1.2 (public domain)."""
import json
from pathlib import Path
from subprocess import check_output

BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
DEST = Path(__file__).resolve().parents[1] / 'public/place-index/world.json'


def read(stem):
    data = check_output(['curl', '--fail', '--silent', '--show-error', '--location',
                         '--max-time', '40', '--retry', '2', f'{BASE}{stem}.geojson'])
    return json.loads(data)['features']


def row(name, coordinates, country, region, kind, rank=0, aliases=()):
    return [name, *[round(x, 5) for x in coordinates], country or '', region or '',
            kind, rank, list(dict.fromkeys(a for a in aliases if a and a != name))]


countries = []
for feature in read('ne_10m_admin_0_countries'):
    p = feature['properties']
    name = p.get('NAME_EN') or p['NAME']
    xy = [p.get('LABEL_X'), p.get('LABEL_Y')]
    if None in xy or not name:
        continue
    aliases = [p.get(key) for key in ('NAME', 'NAME_LONG', 'NAME_ALT', 'ISO_A2', 'ISO_A3', 'NAME_FR', 'NAME_ES', 'NAME_ZH', 'NAME_VI')]
    countries.append(row(name, xy, '', '', 'country', 0, [a for a in aliases if a != '-99']))

cities = []
for feature in read('ne_10m_populated_places_simple'):
    p = feature['properties']
    name = p.get('name')
    if not name:
        continue
    aliases = [p.get('nameascii'), p.get('namepar'), *(p.get('namealt') or '').split('|')]
    cities.append(row(name, feature['geometry']['coordinates'], p.get('adm0name'), p.get('adm1name'),
                      'city', p.get('pop_max') or 0, aliases))

regions = {}
for feature in read('ne_10m_admin_1_label_points'):
    p = feature['properties']
    name, country = p.get('name'), p.get('admin')
    if not name or not country:
        continue
    regions.setdefault((name, country), row(name, feature['geometry']['coordinates'], country, '', 'state'))

airports = []
for feature in read('ne_10m_airports'):
    p = feature['properties']
    name = p.get('name_en') or p.get('name')
    if not name:
        continue
    nick = (p.get('comments') or '').strip()
    aliases = [p.get('iata_code'), p.get('gps_code'), p.get('name'), p.get('name_fr'), p.get('name_zh')]
    if nick.startswith('aka '):
        aliases.append(nick[4:])
    airports.append(row(name, feature['geometry']['coordinates'], '', '', 'airport', p.get('natlscale') or 0, aliases))

DEST.parent.mkdir(parents=True, exist_ok=True)
data = countries + cities + list(regions.values()) + airports
DEST.write_text('[\n' + ',\n'.join(json.dumps(item, ensure_ascii=False, separators=(',', ':')) for item in data) + '\n]\n', encoding='utf-8')
print(f'{len(countries)} countries/territories, {len(cities)} cities/towns, {len(regions)} regions, {len(airports)} airports ({DEST.stat().st_size:,} bytes)')
