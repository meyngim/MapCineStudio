import type { MapLibreEvent, MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { Ref, RefObject } from 'react';
import { cameraEasings } from '@/data/camera-presets';
import { angularDelta } from '@/data/flight-math';
import { cameraAtTime } from '@/data/timeline';
import type { CameraFraming, Timeline } from '@/data/timeline';
import type { CameraKeyframe, Destination, TripTiming } from '@/types/project';

type Playback = {
    trip: TripTiming;
    timeline: Timeline;
    from: number;
    to?: number;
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
    captureRenders: (pixelRatio: number, onRender: () => void) => () => void;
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
            captureRenders(pixelRatio, onRender) {
                const instance = map.current;
                if (!instance) return () => undefined;
                const previousRatio = instance.getPixelRatio();
                const previousRepaint = instance.repaint;
                if (pixelRatio > previousRatio) instance.setPixelRatio(pixelRatio);
                instance.on('render', onRender);
                instance.repaint = true;
                return () => {
                    instance.off('render', onRender);
                    instance.repaint = previousRepaint;
                    if (pixelRatio > previousRatio) instance.setPixelRatio(previousRatio);
                };
            },
            project(lng, lat) {
                const instance = map.current;
                if (!instance) return null;
                const center = instance.getCenter().lng;
                const { x, y } = instance.project([center + angularDelta(center, lng), lat]);
                return { x, y };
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
            play({ trip, timeline, from, to = timeline.total, onTime, onFinish }) {
                stop();
                const instance = map.current;
                const endTime = Math.max(from, Math.min(timeline.total, to));
                const startFrame = cameraAtTime(trip, from, timeline);
                if (!instance || !startFrame) {
                    onFinish(true);
                    return;
                }

                const activeMap = instance;
                let animation = 0;
                instance.stop();
                let lastFrame: CameraFraming | undefined;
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
                    const time = Math.min(endTime, from + Math.max(0, now - started) / 1000);
                    try {
                        const current = cameraAtTime(trip, time, timeline);
                        if (current && current !== lastFrame) {
                            const longitude = activeMap.getCenter().lng;
                            activeMap.jumpTo({
                                ...current,
                                center: [longitude + angularDelta(longitude, current.center[0]), current.center[1]],
                            }, playbackEvent);
                            lastFrame = current;
                        }

                        onTime(time);
                        if (time >= endTime) finish();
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
