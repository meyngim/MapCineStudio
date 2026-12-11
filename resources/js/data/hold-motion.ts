import { clamp } from '@/data/flight-math';
import type { FlightFrame } from '@/data/flight-math';
import type { HoldMotion } from '@/types/project';

export const holdMotions = [
    { id: 'none', name: 'None', hint: 'Keep the camera still.' },
    { id: 'float', name: 'Slow Float', hint: 'A gentle lift and sway while the place stays centered.' },
    { id: 'push', name: 'Slow Push', hint: 'Ease closer, then return to the original frame.' },
    { id: 'orbit', name: 'Gentle Orbit', hint: 'Turn slightly around the place, then settle.' },
] as const satisfies ReadonlyArray<{ id: HoldMotion; name: string; hint: string }>;

export function holdFrame(frame: FlightFrame, motion: HoldMotion, elapsed: number, duration: number): FlightFrame {
    if (motion === 'none' || duration <= 0 || elapsed <= 0 || elapsed >= duration) return frame;
    const t = elapsed / duration;
    // Zero change and velocity at both boundaries so a hold joins the flights without a cut.
    const envelope = Math.sin(Math.PI * t) ** 2;
    const strength = clamp((duration - .25) / 1.5, 0, 1);
    const breathe = envelope * strength;
    if (strength === 0) return frame;
    const turn = Math.sin(2 * Math.PI * t) * breathe;
    const zoom = (amount: number) => clamp(frame.zoom + amount, 0, 22);
    const pitch = (amount: number) => clamp(frame.pitch + amount, 0, 70);

    if (motion === 'float') return {
        ...frame, zoom: zoom(.22 * breathe), pitch: pitch(3.5 * breathe), bearing: frame.bearing + 5.5 * turn,
    };
    if (motion === 'push') return {
        ...frame, zoom: zoom(.55 * breathe), pitch: pitch(2.5 * breathe),
    };
    return {
        ...frame, zoom: zoom(.14 * breathe), pitch: pitch(6.5 * breathe), bearing: frame.bearing + 18 * turn,
    };
}
