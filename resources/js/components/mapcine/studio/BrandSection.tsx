import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { defaultStory, storyFonts } from '@/data/story-styles';
import { logoDataUrl } from '@/lib/story-assets';
import { applyBrandKit, brandKitFrom, useBrandKit } from '@/stores/brand-kit';
import { useStudioStore } from '@/stores/studio-store';
import type { FontId } from '@/types/project';
import StoryColorField from './StoryColorField';

const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm';
const action = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-white/15 px-2.5 text-xs font-semibold hover:bg-white/10 disabled:opacity-40';

const corners = [
    { label: 'Top left', x: 0.1, y: 0.1 },
    { label: 'Top right', x: 0.9, y: 0.1 },
    { label: 'Bottom left', x: 0.1, y: 0.88 },
    { label: 'Bottom right', x: 0.9, y: 0.88 },
];

// Logo, caption colour and font, and the saved brand kit (V4).
export default function BrandSection() {
    const story = useStudioStore((state) => state.story) ?? defaultStory();
    const title = useStudioStore((state) => state.title);
    const changeStory = useStudioStore((state) => state.changeStory);
    const kit = useBrandKit((state) => state.kit);
    const saveKit = useBrandKit((state) => state.save);
    const kitError = useBrandKit((state) => state.error);
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    async function upload(file: File | undefined) {
        if (!file) return;
        setError('');
        try {
            const src = await logoDataUrl(file);
            changeStory((current) => ({ ...current, logo: { src, x: current.logo?.x ?? 0.9, y: current.logo?.y ?? 0.1, width: current.logo?.width ?? 0.14, opacity: current.logo?.opacity ?? 1 } }));
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'The picture could not be read.');
        }
    }

    return (
        <>
            <section className="mc-titles-card grid gap-2.5" aria-label="Logo">
                <h3 className="text-xs font-semibold">Logo or picture</h3>
                <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden aria-label="Choose a logo picture"
                    onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
                {!story.logo ? (
                    <button type="button" className={action} onClick={() => input.current?.click()}>
                        <ImagePlus size={15} aria-hidden="true" /> Add a logo
                    </button>
                ) : (
                    <>
                        <div className="flex items-center gap-2">
                            <img src={story.logo.src} alt="Your logo" className="mc-logo-thumb" />
                            <button type="button" className={action} onClick={() => input.current?.click()}>Replace</button>
                            <button type="button" className={action} aria-label="Remove logo"
                                onClick={() => changeStory(({ logo: _logo, ...current }) => current)}><Trash2 size={14} aria-hidden="true" /></button>
                        </div>
                        <p className="text-[11px] text-slate-300">Drag the logo on the video to move it, or pick a corner.</p>
                        <div className="mc-logo-corners" role="group" aria-label="Logo corner">
                            {corners.map(({ label, x, y }) => (
                                <button key={label} type="button" className={action}
                                    aria-pressed={Math.abs(story.logo!.x - x) < 0.02 && Math.abs(story.logo!.y - y) < 0.02}
                                    onClick={() => changeStory((current) => current.logo ? { ...current, logo: { ...current.logo, x, y } } : current)}>{label}</button>
                            ))}
                        </div>
                        <label className="grid gap-1 text-xs font-medium">Logo size
                            <input type="range" min={0.05} max={0.4} step={0.01} value={story.logo.width}
                                onChange={(event) => changeStory((current) => current.logo ? { ...current, logo: { ...current.logo, width: Number(event.target.value) } } : current, 'logo-size')} />
                        </label>
                        <label className="grid gap-1 text-xs font-medium">Logo see-through
                            <input type="range" min={0.2} max={1} step={0.05} value={story.logo.opacity}
                                onChange={(event) => changeStory((current) => current.logo ? { ...current, logo: { ...current.logo, opacity: Number(event.target.value) } } : current, 'logo-opacity')} />
                        </label>
                    </>
                )}
                {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
            </section>

            <section className="mc-titles-card grid gap-2.5" aria-label="Brand colours and font">
                <h3 className="text-xs font-semibold">Colours and font</h3>
                <StoryColorField label="Main colour" color={story.accent}
                    onChange={(accent) => changeStory((current) => ({ ...current, accent }), 'accent')} />
                <label className="grid gap-1 text-xs font-medium">Caption font
                    <select className={field} value={story.font} onChange={(event) => changeStory((current) => ({ ...current, font: event.target.value as FontId }))}>
                        {storyFonts.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={action} disabled={!kit}
                        title={kit ? 'Use your saved colours, font and logo in this project' : 'Save a brand kit first'}
                        onClick={() => {
                            if (!kit) return;
                            changeStory((current) => applyBrandKit(current, kit, title));
                            setNotice('Brand kit applied.');
                        }}>Apply brand kit</button>
                    <button type="button" className={action} title="Remember these colours, font and logo for every project in this browser"
                        onClick={() => {
                            saveKit(brandKitFrom(story));
                            setNotice('Brand kit saved in this browser.');
                        }}>Save as brand kit</button>
                </div>
                <p role="status" className="text-[11px] text-slate-300">{kitError || notice}</p>
            </section>
        </>
    );
}
