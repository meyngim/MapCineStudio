import { Marker } from 'maplibre-gl';
import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Coordinate } from '@/data/routes';
import { visibleAt } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';
import { pinLabel } from '@/data/story-styles';
import type { CustomPin, Destination, Highlight } from '@/types/project';
import { pinIcons } from './pin-icons';

type StoryMarkersProps = {
    map: RefObject<MapLibreMap | null>;
    pins: CustomPin[];
    callouts: Timeline['callouts'];
    destinations: Destination[];
    draft: Coordinate[];
    shape?: Highlight;
    previewId?: string;
    time: number;
    onVertex: (id: string, index: number, point: Coordinate) => void;
};

export default function StoryMarkers({ map, pins, callouts, destinations, draft, shape, previewId, time, onVertex }: StoryMarkersProps) {
    const markers = useRef(new Map<string, Marker>());
    const [elements, setElements] = useState<Record<string, HTMLElement>>({});
    const moveVertex = useEffectEvent(onVertex);
    const anchors = useMemo(() => {
        const stops = new Map(destinations.map((stop) => [stop.id, stop]));
        // Only location tags sit on the map; other text styles are drawn on
        // the screen by StoryLayer.
        return callouts.flatMap((block) => {
            const stop = stops.get(block.item.destinationId);
            return stop && (!block.item.preset || block.item.preset === 'tag') ? [{ ...block, stop }] : [];
        });
    }, [callouts, destinations]);
    const vertices = useMemo(() => {
        if (shape?.geojson.geometry.type !== 'Polygon') return [];
        return shape.geojson.geometry.coordinates[0].slice(0, -1) as Coordinate[];
    }, [shape]);

    useLayoutEffect(() => {
        const instance = map.current;
        if (!instance) return;
        const activeMap = instance;
        const active = new Set<string>();
        let changed = false;

        function place(key: string, coordinate: Coordinate, anchor: 'center' | 'bottom', vertex?: { id: string; index: number }) {
            active.add(key);
            let marker = markers.current.get(key);
            if (!marker) {
                const element = document.createElement(vertex ? 'button' : 'div');
                if (element instanceof HTMLButtonElement) {
                    element.type = 'button';
                    element.setAttribute('aria-label', `Shape vertex ${(vertex?.index ?? 0) + 1}`);
                    element.addEventListener('click', (event) => event.stopPropagation());
                    element.className = 'cursor-grab touch-none rounded-full outline-teal-200 active:cursor-grabbing';
                } else {
                    element.className = 'pointer-events-none';
                }
                marker = new Marker({ element, anchor, draggable: !!vertex })
                    .setLngLat(coordinate).addTo(activeMap);
                if (vertex) {
                    const handle = marker;
                    handle.on('drag', () => {
                        const { lng, lat } = handle.getLngLat();
                        moveVertex(vertex.id, vertex.index, [lng, lat]);
                    });
                }
                markers.current.set(key, marker);
                changed = true;
            } else {
                const before = marker.getLngLat();
                const [lng, lat] = coordinate;
                const delta = lng - before.lng;
                if (Math.abs(delta - 360 * Math.round(delta / 360)) > 1e-7 || Math.abs(lat - before.lat) > 1e-7) {
                    marker.setLngLat(coordinate);
                }
            }
        }

        for (const pin of pins) place(pin.id, [pin.lng, pin.lat], 'bottom');
        for (const { item, stop } of anchors) place(item.id, [stop.lng, stop.lat], 'bottom');
        draft.forEach((point, index) => place(`draft-${index}`, point, 'center'));
        if (shape) vertices.forEach((point, index) => place(`${shape.id}-${index}`, point, 'center', { id: shape.id, index }));

        for (const [id, marker] of markers.current) {
            if (active.has(id)) continue;
            marker.remove();
            markers.current.delete(id);
            changed = true;
        }
        if (changed) setElements(Object.fromEntries(Array.from(markers.current, ([id, marker]) => [id, marker.getElement()])));
    }, [map, pins, anchors, draft, shape, vertices]);

    useEffect(() => {
        const active = markers.current;
        return () => {
            for (const marker of active.values()) marker.remove();
            active.clear();
        };
    }, []);

    const visibleAtStop = new Map<string, number>();
    return (
        <>
            {pins.map(({ id, label, type, color }) => {
                const Icon = pinIcons[type];
                return elements[id] && createPortal(
                    <span className="flex w-max max-w-40 items-center gap-1.5 rounded-md border border-white/20 bg-[#0D1512] px-2 py-1 text-xs text-white shadow-md">
                        <Icon size={16} className="shrink-0" style={{ color }} aria-hidden="true" />
                        <span className="truncate">{label || pinLabel(type)}</span>
                    </span>, elements[id], id,
                );
            })}
            {anchors.map((block) => {
                const { id, text, kind, destinationId } = block.item;
                const visible = !!text.trim() && (visibleAt(block, time) || previewId === id);
                const stack = visibleAtStop.get(destinationId) ?? 0;
                if (visible) visibleAtStop.set(destinationId, stack + 1);
                return elements[id] && createPortal(
                    <div hidden={!visible} style={{ marginBottom: 35 + 42 * stack }}
                        className={`w-max max-w-52 rounded-lg border border-teal-400/60 bg-[#0D1512] px-3 py-1.5 break-words text-white shadow-lg ${kind === 'number' ? 'font-display text-base font-bold' : kind === 'date' ? 'text-sm font-semibold tabular-nums' : 'text-sm font-medium'}`}>
                        {text}
                    </div>, elements[id], id,
                );
            })}
            {draft.map((_, index) => elements[`draft-${index}`] && createPortal(
                <span className="block size-3 rounded-full border-2 border-white bg-teal-500" aria-hidden="true" />,
                elements[`draft-${index}`], `draft-${index}`,
            ))}
            {shape && vertices.map((_, index) => {
                const key = `${shape.id}-${index}`;
                return elements[key] && createPortal(
                    <span className="grid size-7 place-items-center rounded-full border-2 border-white bg-teal-800 text-xs font-bold text-white shadow-md">{index + 1}</span>,
                    elements[key], key,
                );
            })}
        </>
    );
}
