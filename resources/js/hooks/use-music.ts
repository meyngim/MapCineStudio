import { useEffect, useMemo, useRef, useState } from 'react';
import { duckWindows, musicGainCurve } from '@/data/music';
import { loadMusic } from '@/lib/music-render';
import { useStudioStore } from '@/stores/studio-store';

type MusicOptions = {
    time: number;
    playing: boolean;
    total: number;
    narrationPeaks?: Float32Array;
};

const curveRate = 20;

// Plays the project's background music in time with the preview, with the
// same volume curve (fades, dip under narration) the export uses.
export function useMusic({ time, playing, total, narrationPeaks }: MusicOptions) {
    const music = useStudioStore((state) => state.story?.music);
    const narrationDuration = useStudioStore((state) => state.narration?.duration ?? 0);
    const [buffer, setBuffer] = useState<AudioBuffer>();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const context = useRef<AudioContext | undefined>(undefined);
    const running = useRef<{ source: AudioBufferSourceNode; at: number; offset: number } | undefined>(undefined);
    const latestTime = useRef(time);
    latestTime.current = time;

    const ducks = useMemo(() => narrationPeaks ? duckWindows(narrationPeaks, narrationDuration) : [], [narrationPeaks, narrationDuration]);
    // Rendered in 10-second steps so small timing edits do not re-render it.
    const length = Math.ceil(Math.max(total, 1) / 10) * 10 + 2;
    const track = music?.track;
    const filename = music?.filename;

    useEffect(() => {
        if (!track) {
            setBuffer(undefined);
            setError('');
            return;
        }
        let current = true;
        setLoading(true);
        setError('');
        loadMusic(track, length)
            .then((loaded) => {
                if (!current) return;
                setBuffer(loaded);
                if (!loaded) setError('The uploaded music is not in this browser. Upload it again.');
            })
            .catch(() => { if (current) setError('The music could not be played in this browser.'); })
            .finally(() => { if (current) setLoading(false); });
        return () => { current = false; };
    }, [track, filename, length]);

    function stop() {
        const now = running.current;
        running.current = undefined;
        if (!now) return;
        try { now.source.stop(); } catch { /* already stopped */ }
        now.source.disconnect();
    }

    function start(offset: number) {
        stop();
        if (!buffer || !music || offset >= total) return;
        context.current ??= new AudioContext();
        const audio = context.current;
        void audio.resume();
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.loop = music.track === 'upload';
        const gain = audio.createGain();
        const curve = musicGainCurve(offset, total, music, ducks, curveRate);
        gain.gain.setValueAtTime(curve[0], audio.currentTime);
        gain.gain.setValueCurveAtTime(curve, audio.currentTime, Math.max(0.05, (curve.length - 1) / curveRate));
        source.connect(gain).connect(audio.destination);
        source.start(0, source.loop ? offset % buffer.duration : Math.min(offset, buffer.duration));
        running.current = { source, at: audio.currentTime, offset };
    }

    useEffect(() => {
        if (playing) start(latestTime.current);
        else stop();
        return stop;
        // Restarting on a settings change applies the new volume right away.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing, buffer, music, ducks, total]);

    // A seek while playing restarts the music at the new time.
    useEffect(() => {
        const now = running.current;
        const audio = context.current;
        if (!playing || !now || !audio) return;
        const expected = now.offset + (audio.currentTime - now.at);
        if (Math.abs(expected - time) > 0.4) start(time);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [time, playing]);

    useEffect(() => () => {
        stop();
        void context.current?.close().catch(() => undefined);
        context.current = undefined;
    }, []);

    return { loading, error, ready: !!buffer, ducks };
}
