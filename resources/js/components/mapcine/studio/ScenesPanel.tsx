import { Camera, Check, Globe2, Play, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { cameraStyles, stayMotions } from '@/data/camera-styles';
import type { CameraStyle, CameraStyleMotion } from '@/data/camera-styles';
import { closenessLabel } from '@/data/scene-view';
import type { Timeline } from '@/data/timeline';
import type { TripCameraStyle } from '@/data/trip-pacing';
import type { HoldMotion } from '@/types/project';

// The default camera tool: one card per scene (a place, its view, its time).
// Beginners shape a shot by moving the map and pressing "Use this view"; the
// numbers live in the Advanced drawer passed in as `advanced`.
type Scene = Timeline['stops'][number];

type ScenesPanelProps = {
    scenes: Scene[];
    selectedId?: string;
    thumbnails: Record<string, string | undefined>;
    playing: boolean;
    viewChanged: boolean;
    tripStyle?: TripCameraStyle;
    earthZoomOpening: boolean;
    onSelect: (id: string) => void;
    onUseView: () => void;
    onReset: () => void;
    onPreview: () => void;
    onStay: (id: string, seconds: number) => void;
    onStayEnd: () => void;
    onStayMotion: (motion: HoldMotion) => void;
    onStyle: (style: CameraStyle) => void;
    onEarthZoom: (enabled: boolean) => void;
    advanced: ReactNode;
};

const pixelsPerSecond = 36;
const maxStay = 30;

function seconds(value: number) {
    return `${Number(value.toFixed(1))}s`;
}

export function MotionPreview({ motion }: { motion: CameraStyleMotion | 'still' }) {
    return (
        <span className="mc-motion-preview-art" data-motion={motion} aria-hidden="true">
            <span className="mc-motion-world"><span className="mc-motion-pin" /></span>
        </span>
    );
}

// A drawn stand-in for a scene's view until a real picture has been taken:
// the grid tilts and turns with the scene's camera, so it still shows the angle.
function SceneSchematic({ scene }: { scene: Scene }) {
    const { tilt, bearing, zoom } = scene.keyframe;
    const style = { '--mc-tilt': `${tilt}deg`, '--mc-turn': `${-bearing}deg`, '--mc-grid': `${Math.max(6, 22 - zoom)}px` } as CSSProperties;
    return (
        <span className="mc-scene-schematic" style={style} aria-hidden="true">
            <span className="mc-scene-schematic-ground" />
            <span className="mc-scene-schematic-pin" />
        </span>
    );
}

function StayHandle({ scene, disabled, onStay, onStayEnd }: { scene: Scene; disabled: boolean; onStay: ScenesPanelProps['onStay']; onStayEnd: () => void }) {
    const drag = useRef<{ id: number; x: number; hold: number } | null>(null);
    const stay = scene.keyframe.holdSeconds;
    const { id, name } = scene.destination;

    function set(value: number) {
        const next = Math.round(Math.max(0, Math.min(maxStay, value)) * 10) / 10;
        if (next !== stay) onStay(id, next);
    }

    return (
        <div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            aria-label={`How long the camera stays at ${name}`}
            aria-valuemin={0}
            aria-valuemax={maxStay}
            aria-valuenow={stay}
            aria-valuetext={`${Number(stay.toFixed(1))} seconds`}
            title="Drag left or right to change how long the camera stays here. Arrow keys work too."
            className="mc-scene-stay"
            data-testid="scene-stay"
            onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
                if (disabled || !event.isPrimary || event.button !== 0) return;
                drag.current = { id: event.pointerId, x: event.clientX, hold: stay };
                event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
                const current = drag.current;
                if (current?.id === event.pointerId) set(current.hold + (event.clientX - current.x) / pixelsPerSecond);
            }}
            onLostPointerCapture={() => {
                drag.current = null;
                onStayEnd();
            }}
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                if (disabled) return;
                const step = event.shiftKey ? 1 : 0.1;
                const next = { ArrowRight: stay + step, ArrowUp: stay + step, ArrowLeft: stay - step, ArrowDown: stay - step, Home: 0, End: maxStay }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                set(next);
            }}
        >
            <span className="mc-scene-stay-bar" style={{ width: `${Math.min(100, 8 + stay * 12)}%` }} />
            <span className="mc-scene-stay-label">Stays {seconds(stay)}</span>
            <span className="mc-scene-stay-grip" aria-hidden="true" />
        </div>
    );
}

export default function ScenesPanel({
    scenes, selectedId, thumbnails, playing, viewChanged, tripStyle, earthZoomOpening,
    onSelect, onUseView, onReset, onPreview, onStay, onStayEnd, onStayMotion, onStyle, onEarthZoom, advanced,
}: ScenesPanelProps) {
    // Shot styles are not stored in the project, so remember the last pick here.
    const [shotStyle, setShotStyle] = useState<string>();
    const selected = scenes.find(({ destination }) => destination.id === selectedId) ?? scenes[0];
    const selectedIndex = selected ? scenes.indexOf(selected) : -1;

    if (!scenes.length) {
        return (
            <section aria-label="Your scenes" className="mc-scenes">
                <p className="mc-scenes-empty">Add a place first. Each place becomes a scene you can frame by moving the map.</p>
            </section>
        );
    }

    return (
        <section aria-label="Your scenes" className="mc-scenes" data-testid="scenes-panel">
            <p className="mc-scenes-hint">Pick a scene. Move the map until it looks right, then press <strong>Use this view</strong>.</p>
            <ol className="mc-scene-list" aria-label="Scene list">
                {scenes.map((scene, index) => {
                    const { id, name } = scene.destination;
                    const active = scene === selected;
                    const length = scene.end - scene.start;
                    const thumbnail = thumbnails[id];
                    return (
                        <li key={id} className="mc-scene-card" data-selected={active}
                            data-angle={Math.round(scene.keyframe.tilt)} data-rotate={Math.round(scene.keyframe.bearing)} data-testid="scene-card">
                            <button type="button" className="mc-scene-open" aria-pressed={active} disabled={playing}
                                aria-label={`Scene ${index + 1}: ${name}, ${seconds(length)}`}
                                onClick={() => onSelect(id)}>
                                <span className="mc-scene-thumb">
                                    {thumbnail ? <img src={thumbnail} alt="" /> : <SceneSchematic scene={scene} />}
                                    <span className="mc-scene-number">{index + 1}</span>
                                </span>
                                <span className="mc-scene-text">
                                    <span className="mc-scene-name">{name}</span>
                                    <span className="mc-scene-meta">{closenessLabel(scene.keyframe.zoom)} · {seconds(length)}</span>
                                </span>
                            </button>
                            {active && <StayHandle scene={scene} disabled={playing} onStay={onStay} onStayEnd={onStayEnd} />}
                        </li>
                    );
                })}
            </ol>

            {selected && (
                <div className="mc-scene-actions" aria-label={`Scene ${selectedIndex + 1} camera`} role="group">
                    <button type="button" className="mc-use-view" data-attention={viewChanged} disabled={playing} onClick={onUseView}
                        title="Save the map's current position, closeness, angle, and rotation into this scene">
                        <Camera size={16} aria-hidden="true" /> Use this view
                    </button>
                    <div className="mc-scene-secondary">
                        <button type="button" disabled={playing || selected.end <= selected.start} onClick={onPreview}>
                            <Play size={14} aria-hidden="true" /> Play scene
                        </button>
                        <button type="button" disabled={playing} onClick={onReset} title="Put this scene's camera back to the starting view">
                            <RotateCcw size={14} aria-hidden="true" /> Reset scene
                        </button>
                    </div>
                    <p className="mc-scene-tip">{viewChanged
                        ? 'You moved the map. Press Use this view to keep it for this scene.'
                        : 'Drag to move. Right-drag, or use the Angle and Rotate pad on the map, to tilt and turn.'}</p>
                    <fieldset className="mc-stay-motions" disabled={playing}>
                        <legend>Movement while here</legend>
                        <div>
                            {stayMotions.map(({ id, name, motion }) => {
                                const pressed = (selected.keyframe.holdMotion ?? 'none') === id;
                                return (
                                    <button key={id} type="button" aria-pressed={pressed} className="mc-motion-chip" onClick={() => onStayMotion(id)}>
                                        <MotionPreview motion={motion} />
                                        <span>{name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                </div>
            )}

            <div className="mc-camera-styles" role="group" aria-label="Camera style for the whole video">
                <h3>Camera style</h3>
                <p>Changes every scene. Hover a style to see how it moves.{scenes.length < 2 ? ' Add a second place to use these.' : ''}</p>
                <div className="mc-style-grid">
                    {cameraStyles.map((style) => {
                        const active = style.kind === 'trip' ? tripStyle?.id === style.id : !tripStyle && shotStyle === style.id;
                        return (
                            <button key={style.id} type="button" className="mc-style-card" aria-pressed={active}
                                disabled={playing || scenes.length < 2}
                                onClick={() => {
                                    setShotStyle(style.kind === 'shot' ? style.id : undefined);
                                    onStyle(style);
                                }}>
                                <MotionPreview motion={style.motion} />
                                <span className="mc-style-name">{style.name}{active && <Check size={13} aria-label="applied" />}</span>
                                <span className="mc-style-hint">{style.hint}</span>
                            </button>
                        );
                    })}
                </div>
                {tripStyle && tripStyle.customizedStops.length > 0 && (
                    <p className="mc-style-note">{tripStyle.customizedStops.length === 1 ? '1 scene has' : `${tripStyle.customizedStops.length} scenes have`} their own view. Pick the style again to reset them all.</p>
                )}
                <label className="mc-space-start">
                    <input type="checkbox" checked={earthZoomOpening} disabled={playing} onChange={(event) => onEarthZoom(event.currentTarget.checked)} />
                    <Globe2 size={15} aria-hidden="true" /> Start from space
                </label>
            </div>

            {advanced}
        </section>
    );
}
