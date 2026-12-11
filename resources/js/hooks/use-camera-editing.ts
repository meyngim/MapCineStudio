import { useEffect, useEffectEvent, useState } from 'react';
import type { RefObject } from 'react';
import type { CameraPresetId } from '@/data/camera-presets';
import type { Timeline } from '@/data/timeline';
import type { TripCameraPresetId } from '@/data/trip-pacing';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';
import { useStudioStore } from '@/stores/studio-store';
import type { CameraEasing, Destination, HoldMotion, KeyframeChanges } from '@/types/project';

type CameraEditingOptions = {
    timeline: Timeline;
    camera: RefObject<StudioCameraHandle | null>;
    selectedStop?: Destination;
    onSelectStop: (id: string) => void;
    stopPlayback: () => void;
    playRange: (start: number, end: number) => void;
    sampleAt: (span: { start: number; end: number }, fraction: number) => void;
    resetToStart: () => void;
    requestFrameRefresh: () => void;
};

// Camera panel actions: edit one stop's keyframe, easing, hold motion, apply
// a preset, or retime the whole trip. Moved unchanged from pages/studio.tsx.
export function useCameraEditing({
    timeline, camera, selectedStop, onSelectStop, stopPlayback, playRange, sampleAt, resetToStart, requestFrameRefresh,
}: CameraEditingOptions) {
    const changeKeyframe = useStudioStore((state) => state.changeKeyframe);
    const setFlightEasing = useStudioStore((state) => state.setFlightEasing);
    const applyPreset = useStudioStore((state) => state.applyPreset);
    const applyTripCameraPreset = useStudioStore((state) => state.applyTripCameraPreset);
    const changeTripDuration = useStudioStore((state) => state.changeTripDuration);
    const [presetPreview, setPresetPreview] = useState(0);

    const motionStop = timeline.stops.find(({ destination }) => destination.id === selectedStop?.id);
    const selectedKeyframe = motionStop?.keyframe;
    const flights = timeline.stops.flatMap(({ flight }) => flight ? [flight] : []);
    const firstEasing = flights[0]?.easing;
    const allFlightEasing = flights.every(({ easing }) => easing === firstEasing) ? firstEasing : undefined;
    const stopIndex = timeline.stops.findIndex(({ destination }) => destination.id === selectedStop?.id);
    const previousStop = timeline.stops[stopIndex - 1]?.destination;
    const flightLabel = motionStop?.flight
        ? previousStop ? `Into ${motionStop.destination.name} from ${previousStop.name}` : `Earth zoom into ${motionStop.destination.name}`
        : undefined;

    const focusPreset = useEffectEvent(() => {
        if (selectedStop && selectedKeyframe) camera.current?.focus(selectedStop, selectedKeyframe, false);
    });
    useEffect(() => { if (presetPreview) focusPreset(); }, [presetPreview]);

    function editKeyframe(changes: KeyframeChanges) {
        if (!selectedStop || !selectedKeyframe) return;

        changeKeyframe(selectedStop.id, changes);
        camera.current?.focus(selectedStop, { ...selectedKeyframe, ...changes }, false);
    }

    function changeEasing(easing: CameraEasing, all: boolean) {
        const flight = motionStop?.flight ?? (all ? flights[0] : undefined);
        if (!flight) return;
        setFlightEasing(all ? flights.map(({ destinationId }) => destinationId) : [flight.destinationId], easing);
        if (!motionStop?.flight) onSelectStop(flight.destinationId);
        sampleAt(flight, .34);
    }

    function changeHoldMotion(holdMotion: HoldMotion) {
        if (!motionStop) return;
        changeKeyframe(motionStop.destination.id, { holdMotion });
        if (motionStop.hold.end > motionStop.hold.start) sampleAt(motionStop.hold, .38);
    }

    function previewMotion(kind: 'flight' | 'hold') {
        const span = motionStop?.[kind];
        if (span && span.end > span.start) playRange(span.start, span.end);
    }

    function selectPreset(id: CameraPresetId) {
        applyPreset(id);
        setPresetPreview((request) => request + 1);
    }

    function selectTripPreset(id: TripCameraPresetId) {
        stopPlayback();
        applyTripCameraPreset(id);
        resetToStart();
        setPresetPreview((request) => request + 1);
    }

    function setTotalDuration(seconds: number) {
        stopPlayback();
        changeTripDuration(seconds);
        requestFrameRefresh();
    }

    return {
        motionStop, selectedKeyframe, flights, allFlightEasing, flightLabel,
        editKeyframe, changeEasing, changeHoldMotion, previewMotion, selectPreset, selectTripPreset, setTotalDuration,
    };
}
