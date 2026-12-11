import { DragDropProvider } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';
import type { Destination, DestinationActions } from '@/types/project';
import SortableDestination from './SortableDestination';

type DestinationsPanelProps = {
    destinations: Destination[];
    actions: DestinationActions;
};

export default function DestinationsPanel({ destinations, actions }: DestinationsPanelProps) {
    return (
        <section aria-label="Place list" className="min-w-0 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold">Places</h2>
                <button
                    type="button"
                    disabled={!destinations.length}
                    onClick={actions.clear}
                    className="rounded px-1.5 py-1 text-xs font-medium text-teal-200 hover:bg-white/10 disabled:opacity-40"
                >
                    Clear all
                </button>
            </div>
            {!destinations.length ? (
                <p className="text-xs leading-relaxed text-slate-300">Search for a place or turn on Pick places to click the map. Places appear here in the order they play.</p>
            ) : (
                <DragDropProvider onDragEnd={({ canceled, operation: { source } }) => {
                    if (!canceled && isSortable(source) && source.initialIndex !== source.index) {
                        actions.reorder(String(source.id), source.index);
                    }
                }}>
                    <ol className="flex max-h-64 flex-col gap-1.5 overflow-y-auto p-0.5">
                        {destinations.map((destination, index) => (
                            <SortableDestination key={destination.id} destination={destination} index={index} onRemove={actions.remove} />
                        ))}
                    </ol>
                </DragDropProvider>
            )}
        </section>
    );
}
