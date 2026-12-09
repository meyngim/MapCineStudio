import type { ExpressionSpecification, LayerSpecification, MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { mapThemes } from '@/data/map';
import { builtInThemes } from '@/data/themes';
import type { BuiltInTheme, LabelLanguage, MapThemeColors, ThemeLayers, VectorThemeBase } from '@/data/themes';

const vectorBases = ['dark', 'light'] as const;
const basePrefix = 'mapcine-base-';
const satelliteLayer = 'mapcine-satellite';
const buildingsLayer = 'mapcine-extrusions';
export const terrainSource = 'mapcine-terrain-dem';

// CARTO's glyphs server has no Khmer font (see textField), so Khmer labels load
// their glyphs from MapLibre's demo font server, whose merged Noto Sans covers
// Latin and Khmer. Only used while Khmer or Both labels are selected.
const khmerGlyphs = 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf';

type LayerRole = keyof MapThemeColors;
type VectorLayer = { layer: LayerSpecification; base: VectorThemeBase; role?: LayerRole; roadLabel: boolean; footprint: boolean; normallyVisible: boolean };

function asVectorBase(id: string) {
    return vectorBases.find((base) => id.startsWith(basePrefix + base + '-'));
}

function classify(layer: LayerSpecification): LayerRole | undefined {
    const sourceLayer = 'source-layer' in layer ? layer['source-layer'] : undefined;
    if (layer.type === 'background') return 'land';
    if (layer.type === 'symbol' && layer.layout?.['text-field']) return 'labels';
    if (layer.type === 'fill' && sourceLayer === 'landuse') return 'land';
    if ((layer.type === 'fill' || layer.type === 'line') && sourceLayer === 'water') return 'water';
    if (layer.type === 'line' && sourceLayer === 'boundaries') return 'borders';
    if (layer.type === 'line' && (sourceLayer === 'roads' || layer.id.endsWith('-road_path_areas'))) return 'roads';
}

async function fetchStyle(url: string, signal: AbortSignal): Promise<StyleSpecification> {
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) });
    if (!response.ok) throw new Error('CARTO style unavailable');
    return response.json();
}

export async function loadCanvasStyle(signal: AbortSignal): Promise<StyleSpecification> {
    const styles = await Promise.allSettled(vectorBases.map((base) => fetchStyle(base === 'dark' ? mapThemes.Dark : mapThemes.Light, signal)));
    signal.throwIfAborted();

    let glyphs: string | undefined;
    const sprites: { id: string; url: string }[] = [];
    const sources: StyleSpecification['sources'] = {
        ...mapThemes.Satellite.sources,
        [terrainSource]: {
            type: 'raster-dem',
            tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
            tileSize: 256, maxzoom: 15, encoding: 'terrarium',
        },
    };
    const layers: LayerSpecification[] = [];
    let footprints: { source: string; layer: string } | undefined;
    let firstBase: VectorThemeBase | undefined;

    for (const [index, result] of styles.entries()) {
        if (result.status !== 'fulfilled') continue;
        const base = vectorBases[index];
        const style = result.value;
        firstBase ??= base;
        glyphs ??= style.glyphs;
        if (typeof style.sprite === 'string') sprites.push({ id: base, url: style.sprite });

        const sourceIds = new Map<string, string>();
        for (const [id, source] of Object.entries(style.sources)) {
            // Both CARTO variants currently share the same vector tiles.
            const shared = Object.entries(sources).find(([, existing]) => JSON.stringify(existing) === JSON.stringify(source));
            const sourceId = shared?.[0] ?? (sources[id] ? base + '-' + id : id);
            sources[sourceId] = source;
            sourceIds.set(id, sourceId);
        }
        for (const layer of style.layers) {
            const renamed = {
                ...layer,
                id: basePrefix + base + '-' + layer.id,
                metadata: { 'mapcine:normally-visible': layer.layout?.visibility !== 'none' },
                layout: { ...layer.layout, visibility: base === firstBase ? layer.layout?.visibility ?? 'visible' : 'none' },
            } as LayerSpecification;
            if ('source' in renamed && typeof renamed.source === 'string') renamed.source = sourceIds.get(renamed.source) ?? renamed.source;
            if (renamed.type === 'symbol' && typeof style.sprite === 'string' && typeof renamed.layout?.['icon-image'] === 'string') {
                renamed.layout['icon-image'] = base + ':' + renamed.layout['icon-image'];
            }
            if (renamed.type === 'fill' && renamed['source-layer'] === 'buildings' && typeof renamed.source === 'string') {
                footprints ??= { source: renamed.source, layer: renamed['source-layer'] };
            }
            layers.push(renamed);
        }
    }
    if (!firstBase) throw new Error('No CARTO styles could load');

    // Place the extrusion above the geometry of either vector theme and below both label groups.
    const geometry = layers.filter(({ type }) => type !== 'symbol');
    if (footprints) geometry.push({
        id: buildingsLayer, type: 'fill-extrusion', source: footprints.source, 'source-layer': footprints.layer,
        minzoom: 13, layout: { visibility: 'none' },
        paint: {
            'fill-extrusion-height': ['max', 0, ['to-number', ['get', 'height'], 8]],
            'fill-extrusion-base': ['max', 0, ['min', ['to-number', ['get', 'min_height'], 0], ['to-number', ['get', 'height'], 8]]],
            'fill-extrusion-opacity': 0.93,
        },
    });

    return {
        version: 8, glyphs, sprite: sprites, sources, transition: { duration: 0, delay: 0 },
        layers: [
            ...geometry,
            ...layers.filter(({ type }) => type === 'symbol'),
            // Keep raster tiles warm underneath the live style, then reveal them without reloading it.
            { id: satelliteLayer, type: 'raster', source: 'imagery', paint: { 'raster-opacity': 0, 'raster-fade-duration': 0 } },
        ],
    };
}

function textField(language: LabelLanguage): ExpressionSpecification {
    const local: ExpressionSpecification = ['coalesce', ['get', 'name'], ''];
    const isKhmer: ExpressionSpecification = ['==', ['get', 'script'], 'Khmer'];
    const english: ExpressionSpecification = ['coalesce', ['get', 'name:en'], local];
    if (language === 'en') return english;

    // The inspected CARTO tiles carry genuine Khmer in `name` with a Khmer script tag.
    const khmer: ExpressionSpecification = ['coalesce', ['get', 'name:km'], ['case', isKhmer, local, '']];
    const latin: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['case', isKhmer, '', local]];
    // CARTO's glyphs server serves no Khmer font: Kantumruy Pro 404s there and its
    // Latin fonts carry no Khmer glyphs, so Khmer text would render blank. The
    // renderer switches the glyphs URL to the merged Noto Sans below whenever
    // Khmer is shown, so the Khmer font here must be one that server serves.
    const khmerFont = { 'text-font': ['literal', ['Noto Sans Regular']] } satisfies Record<string, ExpressionSpecification>;
    const translated: ExpressionSpecification = language === 'km' ? ['format', khmer, khmerFont] : [
        'format',
        ['case', ['all', ['!=', latin, ''], ['!=', latin, khmer]], ['concat', latin, '\n'], ''], {},
        khmer, khmerFont,
    ];
    return ['case', ['!=', khmer, ''], translated, ['format', english, {}]];
}

function narrowWidth(width: NonNullable<Extract<LayerSpecification, { type: 'line' }>['paint']>['line-width']) {
    if (typeof width === 'number') return width * 0.6;
    if (width && typeof width === 'object' && 'stops' in width) {
        return { ...width, stops: width.stops.map(([input, size]) => [input, typeof size === 'number' ? size * 0.6 : size]) } as typeof width;
    }
    return width;
}

function labelHalo(color: string) {
    const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 144 ? '#202029' : '#FBF8EF';
}

function paintPalette(map: MapLibreMap, { layer, role }: VectorLayer, colors: MapThemeColors | undefined, minimal: boolean) {
    if (!role) return;
    const color = colors?.[role];
    if (layer.type === 'background') {
        map.setPaintProperty(layer.id, 'background-color', color ?? layer.paint?.['background-color']);
    } else if (layer.type === 'fill') {
        // The native water shadow is deliberately transparent.
        if (layer.paint?.['fill-color'] !== 'transparent') map.setPaintProperty(layer.id, 'fill-color', color ?? layer.paint?.['fill-color']);
    } else if (layer.type === 'line') {
        map.setPaintProperty(layer.id, 'line-color', color ?? layer.paint?.['line-color']);
        if (role === 'roads') {
            const width = layer.paint?.['line-width'];
            map.setPaintProperty(layer.id, 'line-width', minimal ? narrowWidth(width) : width);
        }
    } else if (layer.type === 'symbol') {
        map.setPaintProperty(layer.id, 'text-color', color ?? layer.paint?.['text-color']);
        map.setPaintProperty(layer.id, 'text-halo-color', color ? labelHalo(color) : layer.paint?.['text-halo-color']);
        map.setPaintProperty(layer.id, 'text-halo-width', color ? 1 : layer.paint?.['text-halo-width']);
        if (layer.layout?.['icon-image']) map.setPaintProperty(layer.id, 'icon-color', color ?? layer.paint?.['icon-color']);
    }
}

export function createThemeRenderer(map: MapLibreMap) {
    const catalog = (map.getStyle().layers ?? []).flatMap((layer): VectorLayer[] => {
        const base = asVectorBase(layer.id);
        if (!base) return [];
        const sourceLayer = 'source-layer' in layer && layer['source-layer'];
        return [{
            base, layer, role: classify(layer),
            roadLabel: layer.type === 'symbol' && sourceLayer === 'roads',
            footprint: layer.type === 'fill' && sourceLayer === 'buildings',
            normallyVisible: (layer.metadata as Record<string, unknown> | undefined)?.['mapcine:normally-visible'] !== false,
        }];
    });
    let lastTheme: BuiltInTheme | undefined;
    let lastLanguage: LabelLanguage | undefined;
    const nativeGlyphs = map.getStyle().glyphs;
    let glyphsUrl = nativeGlyphs;

    return (theme: BuiltInTheme, layers: ThemeLayers, language: LabelLanguage) => {
        const satellite = theme.base === 'satellite';
        const hasBase = catalog.some(({ base }) => base === theme.base);
        const base = hasBase ? theme.base : catalog[0]?.base;
        const builtIn = builtInThemes.find((entry) => entry === theme);
        const useNativeColors = hasBase && (builtIn?.id === 'light' || builtIn?.id === 'dark');
        const activeColors = satellite ? undefined : useNativeColors ? undefined : theme.colors;
        const changed = theme !== lastTheme;
        const extrude = !satellite && layers.buildings && !!map.getLayer(buildingsLayer);

        // Switch the glyphs source only when the label language needs Khmer.
        // English keeps CARTO's glyphs; Khmer and Both use the merged Noto Sans.
        const targetGlyphs = language === 'en' ? nativeGlyphs : khmerGlyphs;
        if (targetGlyphs && targetGlyphs !== glyphsUrl) {
            map.setGlyphs(targetGlyphs);
            glyphsUrl = targetGlyphs;
        }

        for (const entry of catalog) {
            const { layer, role, roadLabel, footprint, normallyVisible } = entry;
            const active = entry.base === base;
            const visible = active && normallyVisible
                && (role !== 'labels' || (!satellite && layers.labels && (!roadLabel || layers.roads)))
                && (role !== 'roads' || (!satellite && layers.roads))
                && (role !== 'borders' || (!satellite && layers.borders))
                && (!footprint || !extrude);
            const visibility = visible ? 'visible' : 'none';
            if (map.getLayoutProperty(layer.id, 'visibility') !== visibility) map.setLayoutProperty(layer.id, 'visibility', visibility);
            if (!active) continue;
            if (changed) paintPalette(map, entry, activeColors, builtIn?.id === 'minimal');
            if (!satellite && (changed || language !== lastLanguage) && role === 'labels' && layer.type === 'symbol') {
                if (layer['source-layer'] !== 'buildings') map.setLayoutProperty(layer.id, 'text-field', textField(language));
                // The layout font must match the active glyphs server: the native
                // stacks only exist on CARTO's server, the merged Noto Sans only
                // on the demo server. House numbers have no name, so they keep
                // their text-field but still need the matching font.
                const nativeFont = layer.layout?.['text-font'];
                map.setLayoutProperty(layer.id, 'text-font', language === 'en' && Array.isArray(nativeFont) ? nativeFont : ['Noto Sans Regular']);
            }
        }

        if (map.getLayer(buildingsLayer)) {
            map.setLayoutProperty(buildingsLayer, 'visibility', extrude ? 'visible' : 'none');
            if (changed && !satellite) map.setPaintProperty(buildingsLayer, 'fill-extrusion-color', base === 'dark' ? '#687483' : '#B8B2A7');
        }
        if (changed) map.setPaintProperty(satelliteLayer, 'raster-opacity', satellite ? 1 : 0);
        if (layers.terrain !== !!map.getTerrain()) map.setTerrain(layers.terrain ? { source: terrainSource, exaggeration: 1.35 } : null);
        lastTheme = theme;
        lastLanguage = language;
    };
}
