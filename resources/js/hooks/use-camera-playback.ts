import type { MapLibreEvent, MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import type { Ref, RefObject } from 'react';
import { cameraEasings } from '@/data/camera-presets';
import { angularDelta } from '@/data/flight-math';
import { sceneView } from '@/data/scene-view';
import type { CameraView } from '@/data/scene-view';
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
    // Scenes: read the live view, change tilt and rotation as a user move
    // (so the "Update scene" prompt appears), and take a small picture.
    getView: () => CameraView | null;
    nudge: (change: { pitch?: number; bearing?: number }) => void;
    snapshot: (width: number) => string | null;
    whenIdle: (timeoutMs?: number) => Promise<void>;
    // Frame-by-frame export (V6): render at the video's pixel ratio, and draw
    // the current camera and layers now, once every tile and source is ready.
    prepareExport: (pixelRatio: number) => () => void;
    renderWhenReady: (timeoutMs?: number) => Promise<boolean>;
};

const playbackEvent = { studioCameraPlayback: true };
// Marks a camera change the user asked for with an on-screen control, as
// opposed to a move the studio made itself (fly to a scene, playback).
export const userCameraEvent = { userCamera: true };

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
            getView() {
                const instance = map.current;
                if (!instance) return null;
                const { lng, lat } = instance.getCenter();
                return { center: [lng, lat], zoom: instance.getZoom(), pitch: instance.getPitch(), bearing: instance.getBearing() };
            },
            nudge({ pitch, bearing }) {
                const instance = map.current;
                if (!instance) return;
                stop();
                instance.jumpTo({
                    ...(pitch === undefined ? {} : { pitch: Math.max(0, Math.min(instance.getMaxPitch(), pitch)) }),
                    ...(bearing === undefined ? {} : { bearing }),
                }, userCameraEvent);
            },
            snapshot(width) {
                const source = map.current?.getCanvas();
                if (!source?.width || !source.height) return null;
                const picture = document.createElement('canvas');
                picture.width = width;
                picture.height = Math.max(1, Math.round(width * source.height / source.width));
                const context = picture.getContext('2d');
                if (!context) return null;
                try {
                    context.drawImage(source, 0, 0, picture.width, picture.height);
                    return picture.toDataURL('image/jpeg', 0.72);
                } catch {
                    return null;
                }
            },
            whenIdle(timeoutMs = 6000) {
                const instance = map.current;
                if (!instance) return Promise.resolve();
                return new Promise<void>((resolve) => {
                    const timer = setTimeout(done, timeoutMs);
                    function done() {
                        clearTimeout(timer);
                        instance?.off('idle', done);
                        resolve();
                    }
                    instance.once('idle', done);
                    instance.triggerRepaint();
                });
            },
            // Export mode: the video's pixel ratio, and no label or raster
            // fades. Fades run on the clock, so in a frame-by-frame export
            // they would leave labels half-visible depending on machine
            // speed, and the map would wait for them before it is idle.
            prepareExport(pixelRatio) {
                const instance = map.current;
                if (!instance) return () => undefined;
                const previousRatio = instance.getPixelRatio();
                if (pixelRatio !== previousRatio) instance.setPixelRatio(pixelRatio);
                const fading = instance as unknown as { _fadeDuration?: number };
                const previousFade = fading._fadeDuration;
                if (typeof previousFade === 'number') fading._fadeDuration = 0;
                const rasters = (instance.getStyle()?.layers ?? []).filter((layer) => layer.type === 'raster').map((layer) => ({
                    id: layer.id,
                    fade: instance.getPaintProperty(layer.id, 'raster-fade-duration'),
                }));
                for (const layer of rasters) instance.setPaintProperty(layer.id, 'raster-fade-duration', 0);
                return () => {
                    if (pixelRatio !== previousRatio) instance.setPixelRatio(previousRatio);
                    if (typeof previousFade === 'number') fading._fadeDuration = previousFade;
                    for (const layer of rasters) {
                        if (instance.getLayer(layer.id)) instance.setPaintProperty(layer.id, 'raster-fade-duration', layer.fade);
                    }
                };
            },
            // Waits until the map has every tile and source it needs for the
            // current view (or the timeout passes), then draws synchronously.
            // Returns false when it had to draw with tiles still missing.
            async renderWhenReady(timeoutMs = 8000) {
                const instance = map.current;
                if (!instance) return false;
                // A first synchronous draw makes the map ask for the tiles the
                // new view needs; only then does areTilesLoaded mean anything.
                instance.redraw();
                // Everything was already there: that draw is the final one.
                if (instance.loaded() && instance.areTilesLoaded()) return true;
                const ready = await new Promise<boolean>((resolve) => {
                    const timer = setTimeout(() => finish(false), timeoutMs);
                    function check() {
                        if (instance!.loaded() && instance!.areTilesLoaded()) finish(true);
                    }
                    function finish(value: boolean) {
                        clearTimeout(timer);
                        instance!.off('idle', idle);
                        instance!.off('data', check);
                        instance!.off('sourcedata', check);
                        instance!.off('render', check);
                        resolve(value);
                    }
                    const idle = () => finish(true);
                    instance.on('idle', idle);
                    instance.on('data', check);
                    instance.on('sourcedata', check);
                    // loaded() stays false until the frame after new tile
                    // data, so check again on every render too.
                    instance.on('render', check);
                    instance.triggerRepaint();
                });
                // Drawn in the same task the caller copies the canvas in, so
                // the picture is still in the WebGL drawing buffer.
                instance.redraw();
                return ready;
            },
            seek,
            focus(destination, keyframe, animate) {
                const frame: CameraFraming = sceneView(destination, keyframe);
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
