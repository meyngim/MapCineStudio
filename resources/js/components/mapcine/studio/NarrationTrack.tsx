import { useEffect, useRef } from 'react';
import type { NarrationMetadata } from '@/types/project';

type NarrationTrackProps = {
    narration?: NarrationMetadata;
    peaks?: Float32Array;
    pixelsPerSecond: number;
    onSeek: (time: number) => void;
};

export default function NarrationTrack({
    narration, peaks, pixelsPerSecond, onSeek,
}: NarrationTrackProps) {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const surface = canvas.current;
        const context = surface?.getContext('2d');
        if (!surface || !context || !peaks) return;
        const { width, height } = surface;
        context.clearRect(0, 0, width, height);
        context.fillStyle = '#08786e';
        const barWidth = width / peaks.length;
        peaks.forEach((peak, index) => {
            const amplitude = Math.max(1, peak * (height - 8));
            context.fillRect(index * barWidth, (height - amplitude) / 2, Math.max(1, barWidth * 0.8), amplitude);
        });
    }, [peaks]);

    return (
        <div className="mc-narration-compact">
            <div className="relative h-full">
                {narration && peaks && (
                    <canvas
                        ref={canvas}
                        width={peaks.length}
                        height={48}
                        className="absolute top-0 left-0 h-full rounded-md bg-teal-400/10"
                        style={{ width: narration.duration * pixelsPerSecond }}
                        aria-label={`Waveform for ${narration.filename}`}
                        role="img"
                    />
                )}
                {narration?.markers.map(({ label, time }) => (
                    <button
                        key={label}
                        type="button"
                        onClick={() => onSeek(time)}
                        title={`${label} · ${time.toFixed(2)}s`}
                        className="absolute inset-y-0 z-10 w-6 -translate-x-1/2 text-amber-200 focus-visible:outline-amber-200"
                        style={{ left: time * pixelsPerSecond }}
                    >
                        <span className="absolute inset-y-0 left-1/2 w-px bg-amber-300" aria-hidden="true" />
                        <span className="absolute bottom-0 left-1/2 rounded bg-[#332c18] px-1 text-[10px] whitespace-nowrap">{label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}
