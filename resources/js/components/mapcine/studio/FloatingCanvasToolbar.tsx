import { Check, Globe, Grid2X2, Map as MapIcon, MapPin, Palette, RectangleHorizontal, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { aspectRatios, selectionModes } from '@/data/map';
import type { PlaceResult, SelectionMode } from '@/data/map';
import type { BuiltInTheme } from '@/data/themes';
import AspectPicker from './AspectPicker';
import PlaceSearch from './PlaceSearch';

type PopoverId = 'search' | 'theme' | 'mode' | 'aspect';

type FloatingCanvasToolbarProps = {
    ready: boolean;
    theme: BuiltInTheme;
    themeOptions: BuiltInTheme[];
    onThemeChange: (id: string) => void;
    mode: SelectionMode;
    onModeChange: (mode: SelectionMode) => void;
    hideMode: boolean;
    aspect: (typeof aspectRatios)[number];
    onAspectChange: (aspect: (typeof aspectRatios)[number]) => void;
    onSearchSelect: (place: PlaceResult) => void;
    onSearchAdd: (place: PlaceResult, name?: string) => void;
    getSearchCenter: () => { lng: number; lat: number } | undefined;
};

const modeIcons: Record<SelectionMode, LucideIcon> = {
    Pin: MapPin,
    Country: Globe,
    Province: MapIcon,
    District: Grid2X2,
};

const sectionTitle = 'text-xs font-semibold tracking-wider text-white/50 uppercase';

// One floating pill over the map; each icon opens a small card below it.
// Only one card is open at a time, and it closes on outside click, Escape,
// or once an option is picked. The pill itself is the only thing that
// intercepts clicks — the map stays clickable everywhere else.
export default function FloatingCanvasToolbar({
    ready, theme, themeOptions, onThemeChange, mode, onModeChange, hideMode,
    aspect, onAspectChange, onSearchSelect, onSearchAdd, getSearchCenter,
}: FloatingCanvasToolbarProps) {
    const [open, setOpen] = useState<PopoverId | null>(null);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        function onPointerDown(event: MouseEvent) {
            if (root.current && !root.current.contains(event.target as Node)) setOpen(null);
        }
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') setOpen(null);
        }
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open ]);

    // The mode button is hidden while a story interaction is active; close
    // its card too if one starts while it is open.
    useEffect(() => {
        if (hideMode) setOpen((current) => (current === 'mode' ? null : current));
    }, [hideMode]);

    function toggle(id: PopoverId) {
        setOpen((current) => (current === id ? null : id));
    }

    function toolButton(active: boolean) {
        return `grid size-9 shrink-0 place-items-center rounded-full transition ${active
            ? 'bg-teal-500/25 text-teal-300'
            : 'text-white/75 hover:bg-white/10 hover:text-white'}`;
    }

    const ModeIcon = modeIcons[mode];

    return (
        <div ref={root} className="relative">
            <div className="flex items-center gap-0.5 rounded-full border border-white/15 bg-[#0D1512]/95 p-1 shadow-xl backdrop-blur" role="toolbar" aria-label="Map controls">
                <button type="button" onClick={() => toggle('search')} aria-pressed={open === 'search'} aria-label="Search for a place" data-tooltip="Search for a place" className={toolButton(open === 'search')}>
                    <Search className="h-[18px] w-[18px]" />
                </button>
                <button type="button" onClick={() => toggle('theme')} aria-pressed={open === 'theme'} aria-label="Map theme" data-tooltip={`Map theme: ${theme.name}`} className={toolButton(open === 'theme')}>
                    <Palette className="h-[18px] w-[18px]" />
                </button>
                {!hideMode && (
                    <button type="button" onClick={() => toggle('mode')} aria-pressed={open === 'mode'} aria-label="Map click selects" data-tooltip={`Map click selects: ${mode}`} className={toolButton(open === 'mode')}>
                        <ModeIcon className="h-[18px] w-[18px]" />
                    </button>
                )}
                <button type="button" onClick={() => toggle('aspect')} aria-pressed={open === 'aspect'} aria-label="Aspect ratio" data-tooltip={`Aspect ratio: ${aspect.label}`} className={toolButton(open === 'aspect')}>
                    <RectangleHorizontal className="h-[18px] w-[18px]" />
                </button>
            </div>
            {open ? (
                <div className="mc-control-popover absolute left-1/2 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#12211C] p-3 text-white shadow-2xl">
                    {open === 'search' && (
                        <PlaceSearch
                            autoFocus
                            disabled={!ready}
                            getCenter={getSearchCenter}
                            onSelect={(place) => { onSearchSelect(place); setOpen(null); }}
                            onAdd={(place, name) => { onSearchAdd(place, name); setOpen(null); }}
                        />
                    )}
                    {open === 'theme' && (
                        <div>
                            <p className={sectionTitle}>Map theme</p>
                            <ul className="mt-2 grid max-h-80 gap-1 overflow-y-auto">
                                {themeOptions.map((option) => (
                                    <li key={option.id}>
                                        <button
                                            type="button"
                                            onClick={() => { onThemeChange(option.id); setOpen(null); }}
                                            aria-pressed={theme.id === option.id}
                                            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition ${theme.id === option.id ? 'bg-teal-400/15 text-teal-200' : 'text-white/80 hover:bg-white/10'}`}
                                        >
                                            <span className="flex shrink-0 gap-1" aria-hidden="true">
                                                <span className="size-3.5 rounded-full border border-white/25" style={{ backgroundColor: option.colors.land }} />
                                                <span className="size-3.5 rounded-full border border-white/25" style={{ backgroundColor: option.colors.water }} />
                                                <span className="size-3.5 rounded-full border border-white/25" style={{ backgroundColor: option.colors.roads }} />
                                            </span>
                                            <span className="min-w-0 flex-1 truncate">{option.name}</span>
                                            {theme.id === option.id ? <Check className="h-4 w-4 shrink-0 text-teal-300" /> : null}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {open === 'mode' && (
                        <div>
                            <p className={sectionTitle}>Map click selects</p>
                            <ul className="mt-2 grid gap-1">
                                {selectionModes.map((option) => {
                                    const Icon = modeIcons[option];
                                    return (
                                        <li key={option}>
                                            <button
                                                type="button"
                                                onClick={() => { onModeChange(option); setOpen(null); }}
                                                aria-pressed={mode === option}
                                                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition ${mode === option ? 'bg-teal-400/15 text-teal-200' : 'text-white/80 hover:bg-white/10'}`}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                <span className="min-w-0 flex-1">{option}</span>
                                                {mode === option ? <Check className="h-4 w-4 shrink-0 text-teal-300" /> : null}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                    {open === 'aspect' && (
                        <AspectPicker value={aspect.label} onChange={(next) => { onAspectChange(next); setOpen(null); }} />
                    )}
                </div>
            ) : null}
        </div>
    );
}
