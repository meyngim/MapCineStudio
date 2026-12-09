import { Pause, Play } from 'lucide-react';
import type { ReactNode } from 'react';

function formatTime(time: number) {
    const seconds = Math.floor(time + 1e-9);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

type PlayBarProps = {
    time: number;
    total: number;
    playing: boolean;
    onPlay: () => void;
    onPause: () => void;
    children?: ReactNode;
};

export default function PlayBar({ time, total, playing, onPlay, onPause, children }: PlayBarProps) {
    const Icon = playing ? Pause : Play;
    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 px-3 py-2 sm:px-4">
            <button
                type="button"
                aria-label={playing ? 'Pause timeline' : 'Play timeline'}
                title={playing ? 'Pause' : 'Play'}
                onClick={playing ? onPause : onPlay}
                disabled={total <= 0}
                className="grid size-10 place-items-center rounded-full bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-40"
            >
                <Icon size={16} aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold tabular-nums">{formatTime(time)} / {formatTime(total)}</span>
            {children}
        </div>
    );
}
