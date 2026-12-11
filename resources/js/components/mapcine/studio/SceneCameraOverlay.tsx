import { Check, Move3d, Undo2 } from 'lucide-react';
import { useRef } from 'react';
import type { RefObject } from 'react';
import type { StudioCameraHandle } from '@/hooks/use-camera-playback';

// Drawn over the map while the Scenes tool is open: a pad that tilts and
// turns the camera by dragging (for people who do not know right-drag), and
// the "Update scene" prompt after the map was moved away from the scene.
type Props = {
    camera: RefObject<StudioCameraHandle | null>;
    sceneName?: string;
    changed: boolean;
    disabled: boolean;
    onUpdate: () => void;
    onRevert: () => void;
};

const degreesPerPixel = { bearing: 0.6, pitch: 0.45 };

export default function SceneCameraOverlay({ camera, sceneName, changed, disabled, onUpdate, onRevert }: Props) {
    const drag = useRef<{ id: number; x: number; y: number; pitch: number; bearing: number } | null>(null);

    function nudgeBy(pitch: number, bearing: number) {
        const view = camera.current?.getView();
        if (view) camera.current?.nudge({ pitch: view.pitch + pitch, bearing: view.bearing + bearing });
    }

    return (
        <div className="mc-scene-overlay">
            {changed && sceneName && (
                <div className="mc-update-scene" role="status" data-testid="update-scene-prompt">
                    <span>Map moved. Keep this view for <strong>{sceneName}</strong>?</span>
                    <button type="button" className="mc-update-scene-primary" onClick={onUpdate}>
                        <Check size={14} aria-hidden="true" /> Update scene
                    </button>
                    <button type="button" onClick={onRevert} title="Fly back to the scene's saved view">
                        <Undo2 size={14} aria-hidden="true" /> Go back
                    </button>
                </div>
            )}
            <div
                className="mc-camera-pad"
                role="group"
                tabIndex={disabled ? -1 : 0}
                aria-disabled={disabled}
                aria-label="Angle and rotate pad. Drag up or down to change the angle, left or right to rotate. Arrow keys work too."
                title="Drag up or down for Angle, left or right for Rotate"
                data-testid="camera-pad"
                onPointerDown={(event) => {
                    const view = camera.current?.getView();
                    if (disabled || !view || !event.isPrimary || event.button !== 0) return;
                    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, pitch: view.pitch, bearing: view.bearing };
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                    const current = drag.current;
                    if (current?.id !== event.pointerId) return;
                    camera.current?.nudge({
                        pitch: current.pitch - (event.clientY - current.y) * degreesPerPixel.pitch,
                        bearing: current.bearing + (event.clientX - current.x) * degreesPerPixel.bearing,
                    });
                }}
                onLostPointerCapture={() => { drag.current = null; }}
                onDoubleClick={() => { if (!disabled) camera.current?.nudge({ pitch: 0, bearing: 0 }); }}
                onKeyDown={(event) => {
                    if (disabled) return;
                    const change = { ArrowUp: [5, 0], ArrowDown: [-5, 0], ArrowLeft: [0, -10], ArrowRight: [0, 10] }[event.key];
                    if (!change) return;
                    event.preventDefault();
                    nudgeBy(change[0], change[1]);
                }}
            >
                <Move3d size={20} aria-hidden="true" />
                <span>Angle · Rotate</span>
            </div>
        </div>
    );
}
