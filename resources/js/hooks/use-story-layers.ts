import type { Feature, FeatureCollection, Geometry, LineString } from 'geojson';
import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { greatCircleArc, routeLine } from '@/data/routes';
import type { Coordinate } from '@/data/routes';
import { greatCirclePoint, visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import type { Destination, Highlight } from '@/types/project';

const flowSource = 'mapcine-flow';
const draftSource = 'mapcine-shape-draft';
const prefix = 'mapcine-highlight-';

type Scene = {
    highlights: Timeline['highlights'];
    arrows: Timeline['arrows'];
    destinations: Destination[];
    draft: Coordinate[];
    previewId?: string;
    playing: boolean;
    time: number;
};

type FlowFeature = Feature<Geometry, { color: string; part: 'line' | 'dash' | 'pulse' }>;

function addFlowLayers(map: MapLibreMap, data: FeatureCollection) {
    map.addSource(flowSource, { type: 'geojson', data });
    for (const part of ['line', 'dash'] as const) {
        map.addLayer({
            id: `${flowSource}-${part}`, source: flowSource, type: 'line',
            filter: ['==', ['get', 'part'], part],
            layout: { 'line-cap': 'round' },
            paint: { 'line-color': ['get', 'color'], 'line-width': part === 'dash' ? 5 : 2, 'line-opacity': part === 'dash' ? 1 : 0.45 },
        });
    }
    map.addLayer({
        id: `${flowSource}-pulse`, source: flowSource, type: 'circle', filter: ['==', ['get', 'part'], 'pulse'],
        paint: { 'circle-color': ['get', 'color'], 'circle-radius': 5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 },
    });
}

function dashGeometry(from: Coordinate, to: Coordinate, start: number, end: number) {
    return routeLine(Array.from({ length: 9 }, (_, index) => greatCirclePoint(from, to, start + (end - start) * index / 8)));
}

function syncHighlights(map: MapLibreMap, previous: Map<string, { item: Highlight; visible: boolean }>, scene: Scene) {
    const active = new Set(scene.highlights.map(({ item }) => item.id));
    for (const id of previous.keys()) {
        if (active.has(id)) continue;
        const sourceId = prefix + id;
        if (map.getSource(sourceId)) {
            map.removeLayer(sourceId + '-fill');
            map.removeLayer(sourceId + '-border');
            map.removeSource(sourceId);
        }
        previous.delete(id);
    }

    for (const block of scene.highlights) {
        const { item } = block;
        const sourceId = prefix + item.id;
        const source = map.getSource<GeoJSONSource>(sourceId);
        const visible = visibleAt(block, scene.time) || scene.previewId === item.id;
        const visibility = visible ? 'visible' : 'none';
        const fill = { 'fill-color': item.fillColor, 'fill-opacity': item.fillOpacity };
        const border = { 'line-color': item.borderColor, 'line-width': item.borderWidth };
        const prior = previous.get(item.id);

        if (!source) {
            map.addSource(sourceId, {
                type: 'geojson', data: item.geojson,
                attribution: item.source === 'country' || item.source === 'province' || item.source === 'district'
                    ? '<a href="https://www.geoboundaries.org/" target="_blank" rel="noreferrer">geoBoundaries</a>' : undefined,
            });
            const before = map.getLayer('mapcine-routes-solid')?.id;
            map.addLayer({ id: sourceId + '-fill', source: sourceId, type: 'fill', layout: { visibility }, paint: fill }, before);
            map.addLayer({ id: sourceId + '-border', source: sourceId, type: 'line', layout: { visibility }, paint: border }, before);
        } else {
            if (prior?.item.geojson !== item.geojson) source.setData(item.geojson);
            if (prior?.item !== item) {
                map.setPaintProperty(sourceId + '-fill', 'fill-color', item.fillColor);
                map.setPaintProperty(sourceId + '-fill', 'fill-opacity', item.fillOpacity);
                map.setPaintProperty(sourceId + '-border', 'line-color', item.borderColor);
                map.setPaintProperty(sourceId + '-border', 'line-width', item.borderWidth);
            }
            if (prior?.visible !== visible) {
                map.setLayoutProperty(sourceId + '-fill', 'visibility', visibility);
                map.setLayoutProperty(sourceId + '-border', 'visibility', visibility);
            }
        }
        previous.set(item.id, { item, visible });
    }
}

export function useStoryLayers(map: RefObject<MapLibreMap | null>, scene: Scene) {
    const previous = useRef(new Map<string, { item: Highlight; visible: boolean }>());
    const lastFlow = useRef<{ arcs?: Timeline['arrows']; time?: number; playing?: boolean; active?: boolean }>({});
    const lastDraft = useRef<Coordinate[] | undefined>(undefined);
    const { arrows, destinations } = scene;
    const arcs = useMemo(() => {
        const stops = new Map(destinations.map((stop) => [stop.id, stop]));
        return arrows.flatMap((window) => {
            const { arrow } = window;
            const first = stops.get(arrow.direction === 'forward' ? arrow.fromId : arrow.toId);
            const last = stops.get(arrow.direction === 'forward' ? arrow.toId : arrow.fromId);
            if (!first || !last) return [];
            const from: Coordinate = [first.lng, first.lat];
            const to: Coordinate = [last.lng, last.lat];
            return [{ ...window, from, to, geometry: greatCircleArc(from, to) }];
        });
    }, [arrows, destinations]);

    const sync = useEffectEvent(() => {
        const instance = map.current;
        if (!instance?.getSource('mapcine-routes')) return;
        syncHighlights(instance, previous.current, scene);

        const activeArcs = arcs.filter((arc) => visibleAt(arc, scene.time));
        const source = instance.getSource<GeoJSONSource>(flowSource);
        const last = lastFlow.current;
        if (!source || (!activeArcs.length && last.active) || (activeArcs.length > 0 &&
            (last.arcs !== arrows || last.time !== scene.time || last.playing !== scene.playing))) {
            const features: FlowFeature[] = [];
            for (const { arrow, from, to, geometry, start } of activeArcs) {
                const color = arrow.color;
                const elapsed = (scene.time - start) * arrow.speed;
                features.push({ type: 'Feature', geometry, properties: { part: 'line', color } });
                const spacing = 1 / arrow.count;
                const offset = (elapsed * 0.24) % spacing;
                for (let index = -1; index < arrow.count; index++) {
                    const edge = index * spacing + offset;
                    const begin = Math.max(0, edge);
                    const end = Math.min(1, edge + spacing * 0.46);
                    if (end <= begin) continue;
                    features.push({ type: 'Feature', geometry: dashGeometry(from, to, begin, end), properties: { part: 'dash', color } });
                }
                if (arrow.pulse && scene.playing) {
                    const coordinates = greatCirclePoint(from, to, (elapsed * 0.45) % 1);
                    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates }, properties: { part: 'pulse', color } });
                }
            }
            const data: FeatureCollection = { type: 'FeatureCollection', features };
            if (source) source.setData(data);
            else addFlowLayers(instance, data);
            lastFlow.current = { arcs: arrows, time: scene.time, playing: scene.playing, active: activeArcs.length > 0 };
        }

        const draftSourceInstance = instance.getSource<GeoJSONSource>(draftSource);
        if (!draftSourceInstance || lastDraft.current !== scene.draft) {
            const features: Feature<LineString>[] = scene.draft.length < 2 ? [] : [
                { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: scene.draft } },
            ];
            const data: FeatureCollection<LineString> = { type: 'FeatureCollection', features };
            if (draftSourceInstance) draftSourceInstance.setData(data);
            else {
                instance.addSource(draftSource, { type: 'geojson', data });
                instance.addLayer({
                    id: draftSource, source: draftSource, type: 'line',
                    paint: { 'line-color': '#5eead4', 'line-width': 2, 'line-dasharray': [2, 2] },
                });
            }
            lastDraft.current = scene.draft;
        }
    });

    useEffect(() => {
        const instance = map.current;
        if (!instance) return;
        const restore = () => sync();
        instance.on('style.load', restore);
        return () => { instance.off('style.load', restore); };
    }, [map]);
    useLayoutEffect(() => sync(), [scene, arcs]);
}
