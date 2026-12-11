import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { CameraStyle } from '@/data/camera-styles';
import { sceneView, viewKey, viewsDiffer } from '@/data/scene-view';
import type { CameraView } from '@/data/scene-view';
import type { Timeline } from '@/data/timeline';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { useStudioStore } from '@/stores/studio-store';
import type { HoldMotion } from '@/types/project';

type SceneEditingOptions = {
    timeline: Timeline;
    camera: RefObject<StudioCameraHandle | null>;
    // The Scenes tool is open, so map moves are about framing the selected scene.
    active: boolean;
    playing: boolean;
    selectedId?: string;
    onSelectId: (id: string) => void;
    updateTime: (seconds: number, running: boolean, seek?: boolean) => void;
    playRange: (start: number, end: number) => void;
    onShotStyle: (style: CameraStyle) => void;
};

const thumbnailWidth = 192;

// Direct-manipulation camera (V2). Selecting a scene flies the map to it.
// Moving the map away shows the "Update scene" prompt. "Use this view" saves
// the live map camera into that one scene and nothing else. Thumbnails are
// small pictures of each scene's view, kept in memory only (never saved).
export function useSceneEditing({ timeline, camera, active, playing, selectedId, onSelectId, updateTime, playRange, onShotStyle }: SceneEditingOptions) {
    const setSceneView = useStudioStore((state) => state.setSceneView);
    const resetScene = useStudioStore((state) => state.resetScene);
    const changeKeyframe = useStudioStore((state) => state.changeKeyframe);
    const endHistoryGroup = useStudioStore((state) => state.endHistoryGroup);
    const [movedFrom, setMovedFrom] = useState<string>();
    const [pictures, setPictures] = useState<Record<string, { key: string; url: string }>>({});
    const scene = timeline.stops.find(({ destination }) => destination.id === selectedId) ?? timeline.stops[0];
    const savedView = scene && sceneView(scene.destination, scene.keyframe);

    // Playback moves the map on purpose; that is never a framing change.
    useEffect(() => { if (playing) setMovedFrom(undefined); }, [playing]);

    // Once the map has settled on a scene's saved view, keep a small picture of it.
    function capture(id: string, view: CameraView) {
        const handle = camera.current;
        if (!handle) return;
        void handle.whenIdle().then(() => {
            const live = handle.getView();
            if (!live || viewsDiffer(live, view)) return;
            const url = handle.snapshot(thumbnailWidth);
            if (url) setPictures((current) => ({ ...current, [id]: { key: viewKey(view), url } }));
        });
    }

    function flyTo(id: string, animate = true) {
        const state = useStudioStore.getState();
        const destination = state.destinations.find((stop) => stop.id === id);
        const keyframe = state.keyframes[id];
        if (!destination || !keyframe) return;
        camera.current?.focus(destination, keyframe, animate);
        capture(id, sceneView(destination, keyframe));
    }

    // A scene added in the same click (a fresh duplicate) is not in this
    // render's timeline yet; it is still selected and shown from the store.
    function selectScene(id: string) {
        if (!useStudioStore.getState().destinations.some((stop) => stop.id === id)) return;
        const stop = timeline.stops.find(({ destination }) => destination.id === id);
        camera.current?.stop();
        onSelectId(id);
        setMovedFrom(undefined);
        if (stop) updateTime(stop.hold.start, false, true);
        flyTo(id);
    }

    // Called by the canvas after the user (not the studio) moved the map.
    function userMovedCamera(view: CameraView) {
        if (!active || playing || !scene || !savedView) return;
        setMovedFrom(viewsDiffer(view, savedView) ? scene.destination.id : undefined);
    }

    function keepView() {
        const view = camera.current?.getView();
        if (!scene || !view) return;
        const id = scene.destination.id;
        setSceneView(id, view);
        setMovedFrom(undefined);
        const keyframe = useStudioStore.getState().keyframes[id];
        if (keyframe) capture(id, sceneView(scene.destination, keyframe));
    }

    function revert() {
        if (!scene) return;
        setMovedFrom(undefined);
        flyTo(scene.destination.id);
    }

    function reset() {
        if (!scene) return;
        resetScene(scene.destination.id);
        setMovedFrom(undefined);
        flyTo(scene.destination.id);
    }

    function preview() {
        if (scene && scene.end > scene.start) playRange(scene.start, scene.end);
    }

    function stayMotion(holdMotion: HoldMotion) {
        if (!scene) return;
        changeKeyframe(scene.destination.id, { holdMotion });
        if (scene.hold.end > scene.hold.start) playRange(scene.hold.start, scene.hold.end);
    }

    function chooseStyle(style: CameraStyle) {
        setMovedFrom(undefined);
        onShotStyle(style);
    }

    // Only pictures that still match the scene's current camera are shown.
    const thumbnails: Record<string, string | undefined> = {};
    for (const { destination, keyframe } of timeline.stops) {
        const picture = pictures[destination.id];
        if (picture && picture.key === viewKey(sceneView(destination, keyframe))) thumbnails[destination.id] = picture.url;
    }

    return {
        scene,
        thumbnails,
        viewChanged: active && !playing && !!scene && movedFrom === scene.destination.id,
        selectScene, userMovedCamera, keepView, revert, reset, preview, stayMotion, chooseStyle,
        stay: (id: string, seconds: number) => changeKeyframe(id, { holdSeconds: seconds }),
        stayEnd: endHistoryGroup,
    };
}
