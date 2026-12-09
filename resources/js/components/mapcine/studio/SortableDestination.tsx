import { useSortable } from '@dnd-kit/react/sortable';
import { GripVertical, MapPin, X } from 'lucide-react';
import type { Destination } from '@/types/project';

const destinationIcons = { pin: MapPin };

type SortableDestinationProps = {
    destination: Destination;
    index: number;
    onRemove: (id: string) => void;
};

export default function SortableDestination({ destination, index, onRemove }: SortableDestinationProps) {
    const { ref, handleRef, isDragging } = useSortable({ id: destination.id, index });
    const Icon = destinationIcons[destination.icon];

    return (
        <li
            ref={ref}
            className={`flex min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-[#0D1512] p-1.5 ${isDragging ? 'ring-1 ring-teal-400' : ''}`}
        >
            <button
                ref={handleRef}
                type="button"
                aria-label={`Reorder ${destination.name}`}
                className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-slate-400 hover:bg-white/10 active:cursor-grabbing"
            >
                <GripVertical size={17} aria-hidden="true" />
            </button>
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal-400/15 text-xs font-semibold text-teal-200">{index + 1}</span>
            <div className="min-w-0 flex-1">
                <p className="wrap-break-word text-sm font-medium text-white">{destination.name}</p>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
                    <Icon size={13} aria-label="Pin icon" />
                    <span
                        role="img"
                        aria-label={`Boundary color ${destination.boundaryColor}`}
                        title={`Boundary color ${destination.boundaryColor}`}
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: destination.boundaryColor }}
                    />
                    <span>Zoom {Number(destination.zoom.toFixed(1))}</span>
                </div>
            </div>
            <button
                type="button"
                aria-label={`Remove ${destination.name}`}
                onClick={() => onRemove(destination.id)}
                className="grid size-8 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
            >
                <X size={16} aria-hidden="true" />
            </button>
        </li>
    );
}
