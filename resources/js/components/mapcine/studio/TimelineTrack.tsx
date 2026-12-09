import { GripVertical, Scissors } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';

export type EditorBlock = {
    id: string;
    stopIndex?: number;
    name: string;
    detail: string;
    start: number;
    end: number;
    splitStart?: number;
    holdStart?: number;
    row?: number;
};

type TimelineTrackProps = {
    label: string;
    stacks: number;
    resize?: ReactNode;
    children?: ReactNode;
    blocks?: EditorBlock[];
    editor?: {
        scale: number;
        selectedId?: string;
        time: number;
        onSelect: (id: string) => void;
        onPause: () => void;
        onMove: (block: EditorBlock, start: number) => void;
        onTrim: (block: EditorBlock, end: number) => void;
        onTrimStart?: (block: EditorBlock, start: number) => void;
        onSplit?: (id: string) => void;
    };
};

type Gesture = {
    id: number;
    x: number;
    block: EditorBlock;
    scale: number;
    edge?: 'start' | 'end';
    moved: boolean;
};

export function canSplit(block: EditorBlock, time: number) {
    return block.splitStart !== undefined && time - block.splitStart > 1e-6 && block.end - time > 1e-6;
}

export default function TimelineTrack({ label, stacks, resize, children, blocks, editor }: TimelineTrackProps) {
    const lane = useRef<HTMLDivElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const suppressClick = useRef(false);
    const [moving, setMoving] = useState<{ id: string; offset: number }>();
    const [context, setContext] = useState<string>();
    const scale = editor?.scale ?? 1;

    function laneX(clientX: number) {
        return clientX - (lane.current?.getBoundingClientRect().left ?? 0);
    }

    function begin(event: PointerEvent<HTMLButtonElement>, block: EditorBlock, edge?: Gesture['edge']) {
        if (!event.isPrimary || event.button !== 0 || !editor) return;
        suppressClick.current = false;
        setContext(undefined);
        gesture.current = { id: event.pointerId, x: laneX(event.clientX), block, scale, edge, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function drag(event: PointerEvent<HTMLButtonElement>) {
        const current = gesture.current;
        if (!editor || current?.id !== event.pointerId) return;
        const offset = laneX(event.clientX) - current.x;
        if (!current.moved && Math.abs(offset) < 4) return;

        if (!current.moved) {
            current.moved = true;
            editor.onPause();
        }
        if (current.edge === 'start') editor.onTrimStart?.(current.block, current.block.start + offset / current.scale);
        else if (current.edge === 'end') editor.onTrim(current.block, current.block.end + offset / current.scale);
        else setMoving({ id: current.block.id, offset: Math.max(-current.block.start * scale, offset) });
    }

    function end(event: PointerEvent<HTMLButtonElement>, canceled = false) {
        const current = gesture.current;
        if (!editor || current?.id !== event.pointerId) return;
        gesture.current = null;
        setMoving(undefined);
        suppressClick.current = current.moved;
        if (current.moved && !current.edge && !canceled) {
            const offset = laneX(event.clientX) - current.x;
            editor.onMove(current.block, Math.max(0, current.block.start + offset / current.scale));
        }
    }

    return (
        <>
            <div className="mc-lane-label sticky left-0 z-20 flex min-h-13 items-center border-b border-white/10 bg-[#15241e] px-2 text-xs font-semibold sm:px-3">
                <span>{label}</span>
                {resize}
            </div>
            <div ref={lane} aria-label={label + ' track'} role="group" className="mc-lane-body relative min-w-0 border-b">
                {children}
                {editor && blocks?.map((block) => {
                    const selected = editor.selectedId === block.id;
                    const movingBlock = moving?.id === block.id;
                    const split = canSplit(block, editor.time);
                    const caption = `${block.name} · ${block.detail}`;
                    const width = Math.max(editor.onTrimStart ? 43 : 24, (block.end - block.start) * scale - 1);
                    const showSplit = !!editor.onSplit && selected && width >= 106;
                    const openContext = () => {
                        editor.onSelect(block.id);
                        setContext(block.id);
                    };

                    return (
                        <div
                            key={block.id}
                            data-selected={selected}
                            className={`mc-timeline-clip absolute h-11 rounded-md border text-xs shadow-sm ${movingBlock ? 'z-40 opacity-80' : selected ? 'z-10' : ''} ${selected ? 'border-teal-200 bg-[#13504a]' : 'border-white/15 bg-[#203a36]'}`}
                            style={{
                                top: ((block.row ?? 0) * 100 / stacks) + "%",
                                height: "calc(" + (100 / stacks) + "% - 4px)",
                                left: block.start * scale + (movingBlock ? moving.offset : 0),
                                width,
                            }}
                        >
                            {block.holdStart !== undefined && block.holdStart > block.start && (
                                <div
                                    className="pointer-events-none absolute inset-y-0 right-0 rounded-r-md border-l border-white/15 bg-white/10"
                                    style={{ width: (block.end - block.holdStart) * scale }}
                                />
                            )}
                            <button
                                type="button"
                                title={caption}
                                aria-label={caption}
                                aria-pressed={selected}
                                className={`mc-clip-caption relative h-full w-full touch-none cursor-grab rounded-md text-left outline-teal-200 select-none active:cursor-grabbing ${editor.onTrimStart ? 'pl-5' : 'pl-1.5'} ${showSplit ? 'pr-12' : 'pr-4'}`}
                                onPointerDown={(event) => begin(event, block)}
                                onPointerMove={drag}
                                onPointerUp={(event) => end(event)}
                                onPointerCancel={(event) => end(event, true)}
                                onLostPointerCapture={(event) => end(event, true)}
                                onClick={(event) => {
                                    if (!suppressClick.current || event.detail === 0) editor.onSelect(block.id);
                                    suppressClick.current = false;
                                }}
                                onContextMenu={editor.onSplit ? (event) => { event.preventDefault(); openContext(); } : undefined}
                                onKeyDown={(event) => {
                                    if (event.key === 'Escape') setContext(undefined);
                                    if (editor.onSplit && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
                                        event.preventDefault();
                                        openContext();
                                    }
                                }}
                            >
                                <span className="block truncate font-semibold">{block.name}</span>
                                <span className="mc-clip-detail block truncate text-[10px] text-teal-100/80">{block.detail}</span>
                            </button>
                            {showSplit && (
                                <button
                                    type="button"
                                    title="Split at playhead"
                                    aria-label={`Split ${block.name} at playhead`}
                                    disabled={!split}
                                    onClick={() => { setContext(undefined); editor.onSplit?.(block.id); }}
                                    className="mc-clip-split absolute top-1 right-4 grid size-8 place-items-center rounded bg-[#153e38] text-teal-100 hover:bg-[#176a5e] disabled:opacity-40"
                                >
                                    <Scissors size={14} aria-hidden="true" />
                                </button>
                            )}
                            {(editor.onTrimStart ? ['start', 'end'] as const : ['end'] as const).map((edge) => (
                                <button
                                    key={edge}
                                    type="button"
                                    aria-label={editor.onTrimStart ? `Trim ${block.name} ${edge}` : `Trim ${block.name}`}
                                    title={`Drag to trim ${edge}`}
                                    className={`mc-clip-edge absolute inset-y-0 grid w-4 touch-none cursor-ew-resize place-items-center bg-white/5 text-teal-100 outline-teal-200 hover:bg-white/20 ${edge === 'start' ? 'left-0 rounded-l-md' : 'right-0 rounded-r-md'}`}
                                    onPointerDown={(event) => begin(event, block, edge)}
                                    onPointerMove={drag}
                                    onPointerUp={(event) => end(event)}
                                    onPointerCancel={(event) => end(event, true)}
                                    onLostPointerCapture={(event) => end(event, true)}
                                    onKeyDown={(event) => {
                                        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                                        event.preventDefault();
                                        editor.onPause();
                                        const offset = event.key === 'ArrowLeft' ? -0.1 : 0.1;
                                        if (edge === 'start') editor.onTrimStart?.(block, block.start + offset);
                                        else editor.onTrim(block, block.end + offset);
                                    }}
                                >
                                    <GripVertical size={12} aria-hidden="true" />
                                </button>
                            ))}
                            {editor.onSplit && context === block.id && selected && (
                                <button
                                    type="button"
                                    disabled={!split}
                                    onClick={() => { setContext(undefined); editor.onSplit?.(block.id); }}
                                    className="mc-clip-context absolute top-1 left-1 z-20 rounded-md border border-teal-200/40 bg-[#0D1512] px-2 py-2 font-medium whitespace-nowrap shadow-lg hover:bg-[#153e38] disabled:text-slate-400"
                                >
                                    Split at playhead
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </>
    );
}
