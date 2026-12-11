import { useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import type { useNarration } from '@/hooks/use-narration';
import { cameraAtTime } from '@/data/timeline';
import type { Timeline } from '@/data/timeline';

type PlaybackOptions = {
    trip: Parameters<typeof cameraAtTime>[0];
    timeline: Timeline;
    audio: ReturnType<typeof useNarration>;
    // Called whenever the playhead moves so transient story previews can clear.
    onTimeJump: () => void;
};

// Owns the transport: playhead time, play/pause, seeking, and keeping the
// map camera and the narration audio in step. Behaviour moved unchanged from
// pages/studio.tsx.
export function usePlayback({ trip, timeline, audio, onTimeJump }: PlaybackOptions) {
    const camera = useRef<StudioCameraHandle>(null);
    const currentTime = useRef(0);
    const [playing, setPlaying] = useState(false);
    const [playbackError, setPlaybackError] = useState(false);
    const [time, setTime] = useState(0);
    const [frameVersion, setFrameVersion] = useState(0);
    const playbackSignature = useMemo(() => JSON.stringify(timeline.cameraBlocks), [timeline]);

    // While playing, the map moves on its own every frame; React only needs
    // the time for the playhead, story layer and strip, so it re-renders the
    // studio at most 30 times a second (V7 performance). Seeks, pauses and
    // the last frame always update at once.
    const lastRender = useRef(0);
    function updateTime(seconds: number, running: boolean, seek = false) {
        currentTime.current = seconds;
        const now = performance.now();
        if (!running || seek || now - lastRender.current >= 1000 / 30) {
            lastRender.current = now;
            setTime(seconds);
        }
        onTimeJump();
        audio.sync(seconds, running, seek);
    }

    function seekTo(seconds: number) {
        camera.current?.stop();
        const next = Math.max(0, Math.min(timeline.total, seconds));
        updateTime(next, false, true);
        const frame = cameraAtTime(trip, next, timeline);
        if (frame) camera.current?.seek(frame);
    }

    const timingChanged = useEffectEvent(() => {
        camera.current?.stop();
        if (currentTime.current > timeline.total) seekTo(timeline.total);
    });
    // Stop or retime the running transport before a timeline edit is painted.
    useLayoutEffect(() => timingChanged(), [playbackSignature, timeline.total]);

    const refreshFrame = useEffectEvent(() => seekTo(currentTime.current));
    useLayoutEffect(() => { if (frameVersion) refreshFrame(); }, [frameVersion]);

    // Re-render the map frame at the current playhead (after undo, aspect change, etc.).
    function requestFrameRefresh() {
        setFrameVersion((version) => version + 1);
    }

    function playRange(start: number, end: number) {
        if (!camera.current || playing || end <= start) return;

        setPlaybackError(false);
        setPlaying(true);
        camera.current.play({
            trip,
            timeline,
            from: start,
            to: end,
            onTime: (seconds) => updateTime(seconds, seconds < end),
            onFinish: (failed) => {
                audio.sync(currentTime.current, false, true);
                setPlaying(false);
                setPlaybackError(failed);
            },
        });
    }

    function playTrip() {
        playRange(currentTime.current < timeline.total ? currentTime.current : 0, timeline.total);
    }

    function stop() {
        camera.current?.stop();
    }

    // Plays when stopped, pauses when playing. Returns false when there is
    // nothing to play so the caller can open the place search instead.
    function togglePlayback() {
        if (playing) {
            stop();
            return true;
        }
        if (timeline.total <= 0) return false;
        playTrip();
        return true;
    }

    // Moves the playhead without moving the map, for motion sample previews.
    function sampleAt(span: { start: number; end: number }, fraction: number) {
        stop();
        currentTime.current = span.start + (span.end - span.start) * fraction;
        requestFrameRefresh();
    }

    // Used by export, which drives the playhead itself.
    function setExportTime(seconds: number) {
        currentTime.current = seconds;
        setTime(seconds);
    }

    // The playhead goes back to the start (new trip style, new project).
    function resetToStart() {
        currentTime.current = 0;
        setTime(0);
        audio.sync(0, false, true);
    }

    return {
        camera, currentTime, time, playing, playbackError,
        seekTo, updateTime, playRange, playTrip, stop, togglePlayback,
        sampleAt, setExportTime, resetToStart, requestFrameRefresh,
    };
}
