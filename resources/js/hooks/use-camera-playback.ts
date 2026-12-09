import type { MapLibreEvent, MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { Ref, RefObject } from 'react';
import { cameraEasings } from '@/data/camera-presets';
import { cameraAtTime } from '@/data/timeline';
import type { CameraFraming, Timeline } from '@/data/timeline';
import type { CameraKeyframe, Destination, TripTiming } from '@/types/project';

type Playback = {
    trip: TripTiming;
    timeline: Timeline;
    from: number;
    onTime: (seconds: number) => void;
    onFinish: (failed: boolean) => void;
};

export type StudioCameraHandle = {
    focus: (destination: Destination, keyframe: CameraKeyframe, animate: boolean) => void;
    seek: (frame: CameraFraming) => void;
    play: (playback: Playback) => void;
    stop: () => void;
    // Export reads the live map canvas and projects places onto it so the
    // recording can draw the pins and callouts that live as DOM markers.
    getCanvas: () => HTMLCanvasElement | null;
    project: (lng: number, lat: number) => { x: number; y: number } | null;
};

const playbackEvent = { studioCameraPlayback: true };

export function useCameraPlayback(map: RefObject<MapLibreMap | null>, cameraRef: Ref<StudioCameraHandle>) {
    const finishPlayback = useRef<(() => void) | null>(null);
    const stop = useCallback(() => finishPlayback.current?.(), []);

    useEffect(() => stop, [stop]);

    useImperativeHandle(cameraRef, () => {
        function seek(frame: CameraFraming) {
            stop();
            map.current?.jumpTo(frame);
        }

        return {
            stop,
            getCanvas() {
                return map.current?.getCanvas() ?? null;
            },
            project(lng, lat) {
                const point = map.current?.project([lng, lat]);
                return point ? { x: point.x, y: point.y } : null;
            },
            seek,
            focus(destination, keyframe, animate) {
                const frame: CameraFraming = {
                    center: [destination.lng, destination.lat], zoom: keyframe.zoom, pitch: keyframe.tilt, bearing: keyframe.bearing,
                };
                if (animate) {
                    stop();
                    map.current?.flyTo({ ...frame, duration: 850, easing: cameraEasings[keyframe.easing] });
                } else {
                    seek(frame);
                }
            },
            play({ trip, timeline, from, onTime, onFinish }) {
                stop();
                const instance = map.current;
                const startFrame = cameraAtTime(trip, from, timeline);
                if (!instance || !startFrame) {
                    onFinish(true);
                    return;
                }

                const activeMap = instance;
                let animation = 0;
                let blockIndex = -1;
                const started = performance.now();

                function finish(failed = false, manual = false) {
                    finishPlayback.current = null;
                    cancelAnimationFrame(animation);
                    activeMap.off('movestart', cancelOnManualMove);
                    if (!manual) activeMap.stop();
                    onFinish(failed);
                }

                function cancelOnManualMove(event: MapLibreEvent & { studioCameraPlayback?: boolean }) {
                    if (!event.studioCameraPlayback) finish(false, true);
                }

                function frame(now: number) {
                    const time = Math.min(timeline.total, from + Math.max(0, now - started) / 1000);
                    try {
                        let nextIndex = Math.max(0, blockIndex);
                        const blocks = timeline.cameraBlocks;
                        while (blocks[nextIndex] && blocks[nextIndex].end <= time) nextIndex++;

                        if (nextIndex !== blockIndex) {
                            blockIndex = nextIndex;
                            const block = blocks[blockIndex];
                            const current = cameraAtTime(trip, time, timeline);
                            if (current) activeMap.jumpTo(current, playbackEvent);

                            if (block?.type === 'flight') {
                                const easing = cameraEasings[block.easing];
                                const offset = (time - block.start) / (block.end - block.start);
                                const easedOffset = easing(offset);
                                const options = {
                                    ...block.to,
                                    duration: (block.end - time) * 1000,
                                    easing: (progress: number) => easedOffset < 1
                                        ? (easing(offset + (1 - offset) * progress) - easedOffset) / (1 - easedOffset)
                                        : progress,
                                    essential: true,
                                };
                                if (block.easing === 'Linear' && Math.abs(activeMap.getZoom() - block.to.zoom) < 0.001) {
                                    activeMap.easeTo(options, playbackEvent);
                                } else {
                                    activeMap.flyTo(options, playbackEvent);
                                }
                            }
                        }

                        onTime(time);
                        if (time >= timeline.total) finish();
                        else animation = requestAnimationFrame(frame);
                    } catch {
                        finish(true);
                    }
                }

                finishPlayback.current = finish;
                activeMap.on('movestart', cancelOnManualMove);
                frame(started);
            },
        };
    }, [map, stop]);
}
