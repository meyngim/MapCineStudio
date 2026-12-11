import { ChevronLeft, ChevronRight, Copy, Layers, Plus, Trash2, Type } from 'lucide-react';
import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { Timeline } from '@/data/timeline';

// The default bottom bar (V3): a storyboard of scene cards. Click a card to
// open that scene; drag a card to reorder; drag its right edge to make the
// camera stay longer; "+" between cards adds a place there. The multi-track
// editor is still one click away behind "Advanced timeline".
type SceneStripProps = {
    timeline: Timeline;
    time: number;
    playing: boolean;
    selectedId?: string;
    onSelect: (id: string) => void;
    onReorder: (id: string, index: number) => void;
    onStay: (id: string, seconds: number) => void;
    onStayEnd: () => void;
    onInsert: (index: number) => void;
    onDuplicate: (id: string) => void;
    onDelete: (id: string) => void;
};

const pixelsPerSecond = 30;
const minWidth = 128;
const maxWidth = 340;
const dragThreshold = 6;

function seconds(value: number) {
    return `${Number(value.toFixed(1))}s`;
}

type Drag = { id: number; sceneId: string; index: number; x: number; moved: boolean; target: number };

export default function SceneStrip({
    timeline, time, playing, selectedId, onSelect, onReorder, onStay, onStayEnd, onInsert, onDuplicate, onDelete,
}: SceneStripProps) {
    const list = useRef<HTMLOListElement>(null);
    const drag = useRef<Drag | null>(null);
    const resize = useRef<{ id: number; x: number; stay: number } | null>(null);
    const [dropIndex, setDropIndex] = useState<number>();
    const { stops } = timeline;
    const counts = new Map<string, { text: number; areas: number }>();
    for (const { item } of timeline.callouts) {
        const id = item.anchor?.sceneId ?? item.destinationId;
        counts.set(id, { text: (counts.get(id)?.text ?? 0) + 1, areas: counts.get(id)?.areas ?? 0 });
    }
    for (const { item } of timeline.highlights) {
        const id = item.anchor?.sceneId;
        if (id) counts.set(id, { text: counts.get(id)?.text ?? 0, areas: (counts.get(id)?.areas ?? 0) + 1 });
    }

    // Where a dragged card would land: the gap nearest the pointer.
    function targetIndex(clientX: number, from: number) {
        const cards = [...(list.current?.querySelectorAll<HTMLElement>('[data-scene-card]') ?? [])];
        let index = cards.findIndex((card) => {
            const box = card.getBoundingClientRect();
            return clientX < box.left + box.width / 2;
        });
        if (index < 0) index = cards.length;
        return index > from ? index - 1 : index;
    }

    function moveCard(event: KeyboardEvent, id: string, index: number) {
        if (!event.altKey || playing) return;
        const target = event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1 : undefined;
        if (target === undefined || target < 0 || target >= stops.length) return;
        event.preventDefault();
        onReorder(id, target);
    }

    if (!stops.length) {
        return (
            <div className="mc-strip-empty">
                <button type="button" className="mc-strip-add-first" onClick={() => onInsert(0)}>
                    <Plus size={15} aria-hidden="true" /> Add your first place
                </button>
            </div>
        );
    }

    const addButton = (index: number) => (
        <li className="mc-strip-gap" key={`add-${index}`}>
            <button type="button" className="mc-strip-add" disabled={playing}
                aria-label={index === 0 ? 'Add a place at the start' : `Add a place after scene ${index}`}
                title={index === 0 ? 'Add a place at the start' : `Add a place after scene ${index}`}
                onClick={() => onInsert(index)}>
                <Plus size={14} aria-hidden="true" />
            </button>
        </li>
    );

    return (
        <div className="mc-strip-wrap" data-testid="scene-strip">
            <ol ref={list} className="mc-strip" aria-label="Scene storyboard" data-dragging={dropIndex !== undefined}>
                {addButton(0)}
                {stops.map((stop, index) => {
                    const { id, name } = stop.destination;
                    const length = stop.end - stop.start;
                    const width = Math.max(minWidth, Math.min(maxWidth, length * pixelsPerSecond));
                    const selected = id === selectedId;
                    const current = time >= stop.start && (time < stop.end || (index === stops.length - 1 && time <= stop.end));
                    const progress = current && length > 0 ? Math.min(1, (time - stop.start) / length) : 0;
                    const count = counts.get(id);
                    const stay = stop.keyframe.holdSeconds;
                    return [
                        <li key={id} className="mc-strip-card" data-scene-card data-selected={selected} data-current={current}
                            data-drop-before={dropIndex === index} style={{ width }}>
                            <button
                                type="button"
                                className="mc-strip-main"
                                disabled={playing}
                                aria-pressed={selected}
                                aria-label={`Scene ${index + 1}: ${name}, ${seconds(length)}`}
                                aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
                                title="Click to open. Drag, or Alt + arrow keys, to reorder."
                                onKeyDown={(event) => moveCard(event, id, index)}
                                onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
                                    if (playing || !event.isPrimary || event.button !== 0) return;
                                    drag.current = { id: event.pointerId, sceneId: id, index, x: event.clientX, moved: false, target: index };
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                }}
                                onPointerMove={(event) => {
                                    const current = drag.current;
                                    if (current?.id !== event.pointerId) return;
                                    if (!current.moved && Math.abs(event.clientX - current.x) < dragThreshold) return;
                                    current.moved = true;
                                    current.target = targetIndex(event.clientX, current.index);
                                    setDropIndex(current.target >= current.index ? current.target + 1 : current.target);
                                }}
                                onPointerUp={(event) => {
                                    const current = drag.current;
                                    if (current?.id !== event.pointerId) return;
                                    drag.current = null;
                                    setDropIndex(undefined);
                                    if (current.moved) {
                                        if (current.target !== current.index) onReorder(current.sceneId, current.target);
                                    } else onSelect(id);
                                }}
                                onLostPointerCapture={() => { drag.current = null; setDropIndex(undefined); }}
                                onClick={(event) => {
                                    // Keyboard activation (Enter or Space) has no pointer events.
                                    if (event.detail === 0) onSelect(id);
                                }}
                            >
                                <span className="mc-strip-progress" style={{ width: `${progress * 100}%` }} aria-hidden="true" />
                                <span className="mc-strip-number">{index + 1}</span>
                                <span className="mc-strip-name">{name}</span>
                                <span className="mc-strip-meta">
                                    {seconds(length)}
                                    {count?.text ? <span className="mc-strip-chip" title="Text in this scene"><Type size={11} aria-hidden="true" />{count.text}</span> : null}
                                    {count?.areas ? <span className="mc-strip-chip" title="Highlighted areas in this scene"><Layers size={11} aria-hidden="true" />{count.areas}</span> : null}
                                </span>
                            </button>
                            <div
                                className="mc-strip-resize"
                                role="slider"
                                tabIndex={playing ? -1 : 0}
                                aria-label={`How long the camera stays at ${name}`}
                                aria-valuemin={0}
                                aria-valuemax={30}
                                aria-valuenow={stay}
                                aria-valuetext={`${Number(stay.toFixed(1))} seconds`}
                                title="Drag to make this scene longer or shorter"
                                onPointerDown={(event) => {
                                    if (playing || !event.isPrimary || event.button !== 0) return;
                                    resize.current = { id: event.pointerId, x: event.clientX, stay };
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                }}
                                onPointerMove={(event) => {
                                    const current = resize.current;
                                    if (current?.id !== event.pointerId) return;
                                    const next = Math.round(Math.max(0, Math.min(30, current.stay + (event.clientX - current.x) / pixelsPerSecond)) * 10) / 10;
                                    if (next !== stay) onStay(id, next);
                                }}
                                onLostPointerCapture={() => { resize.current = null; onStayEnd(); }}
                                onKeyDown={(event) => {
                                    if (playing) return;
                                    const step = event.shiftKey ? 1 : 0.1;
                                    const next = { ArrowRight: stay + step, ArrowUp: stay + step, ArrowLeft: stay - step, ArrowDown: stay - step }[event.key];
                                    if (next === undefined) return;
                                    event.preventDefault();
                                    onStay(id, Math.round(Math.max(0, Math.min(30, next)) * 10) / 10);
                                }}
                            />
                            {selected && !playing && (
                                <div className="mc-strip-tools" role="group" aria-label={`Scene ${index + 1} actions`}>
                                    <button type="button" aria-label={`Move scene ${index + 1} earlier`} title="Move earlier" disabled={index === 0}
                                        onClick={() => onReorder(id, index - 1)}><ChevronLeft size={13} aria-hidden="true" /></button>
                                    <button type="button" aria-label={`Move scene ${index + 1} later`} title="Move later" disabled={index === stops.length - 1}
                                        onClick={() => onReorder(id, index + 1)}><ChevronRight size={13} aria-hidden="true" /></button>
                                    <button type="button" aria-label={`Duplicate scene ${index + 1}`} title="Duplicate" onClick={() => onDuplicate(id)}>
                                        <Copy size={13} aria-hidden="true" />
                                    </button>
                                    <button type="button" aria-label={`Delete scene ${index + 1}`} title="Delete (Undo brings it back)" onClick={() => onDelete(id)}>
                                        <Trash2 size={13} aria-hidden="true" />
                                    </button>
                                </div>
                            )}
                        </li>,
                        addButton(index + 1),
                    ];
                })}
            </ol>
        </div>
    );
}
