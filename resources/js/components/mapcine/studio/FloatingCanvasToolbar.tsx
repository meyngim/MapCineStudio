import { Check, Globe, Grid2X2, Map as MapIcon, MapPin, Palette, RectangleHorizontal, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { aspectRatios, selectionModes } from '@/data/map';
import type { PlaceResult, SelectionMode } from '@/data/map';
import type { BuiltInTheme } from '@/data/themes';
import PlaceSearch from './PlaceSearch';

type PopoverId = 'search' | 'theme' | 'mode' | 'aspect';
type OpenPopover = { id: PopoverId; pinned: boolean };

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

const modeDescriptions: Record<SelectionMode, string> = {
    Pin: 'Turn on numbered stop picking',
    Country: 'Select a national boundary',
    Province: 'Select a regional boundary',
    District: 'Select a local boundary',
};

export default function FloatingCanvasToolbar({
    ready, theme, themeOptions, onThemeChange, mode, onModeChange, hideMode,
    aspect, onAspectChange, onSearchSelect, onSearchAdd, getSearchCenter,
}: FloatingCanvasToolbarProps) {
    const [open, setOpen] = useState<OpenPopover | null>(null);
    const root = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const focusOnOpen = useRef(false);
    const groupId = useId();
    const visible = open?.id === 'mode' && hideMode ? null : open;
    const visibleId = visible?.id;
    const pinned = visible?.pinned;

    function cancelClose() {
        clearTimeout(closeTimer.current);
    }

    useEffect(() => () => clearTimeout(closeTimer.current), []);

    useEffect(() => {
        if (hideMode) setOpen((current) => current?.id === 'mode' ? null : current);
    }, [hideMode]);

    useEffect(() => {
        if (!visibleId) return;

        if (focusOnOpen.current) {
            focusOnOpen.current = false;
            const focusTarget = visibleId === 'search'
                ? panel.current?.querySelector<HTMLInputElement>('input:not(:disabled)')
                : panel.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
                    ?? panel.current?.querySelector<HTMLButtonElement>('button');
            (focusTarget ?? panel.current)?.focus();
        }

        function onPointerDown(event: PointerEvent) {
            if (!root.current?.contains(event.target as Node)) setOpen(null);
        }

        function onKeyDown(event: KeyboardEvent) {
            if (event.key !== 'Escape') return;
            if (root.current?.contains(document.activeElement)) {
                root.current.querySelector<HTMLButtonElement>(`[data-popover="${visibleId}"]`)?.focus();
            }
            setOpen(null);
        }

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [visibleId, pinned]);

    function showOnHover(id: PopoverId, pointerType: string) {
        if (pointerType !== 'mouse') return;
        cancelClose();
        if (panel.current?.contains(document.activeElement)) return;
        setOpen((current) => current?.id === id ? current : { id, pinned: false });
    }

    function activate(id: PopoverId, keyboard: boolean) {
        cancelClose();
        const isOpen = visibleId === id && pinned;
        focusOnOpen.current = !isOpen && (keyboard || id === 'search');
        setOpen(isOpen ? null : { id, pinned: true });
    }

    function closeAfterSelection() {
        if (visibleId && panel.current?.contains(document.activeElement)) {
            root.current?.querySelector<HTMLButtonElement>(`[data-popover="${visibleId}"]`)?.focus();
        }
        setOpen(null);
    }

    const ModeIcon = modeIcons[mode];
    const tools: { id: PopoverId; label: string; summary: string; help: string; icon: LucideIcon }[] = [
        { id: 'search', label: 'Search for a place', summary: '', help: 'Find a location or add a stop.', icon: Search },
        { id: 'theme', label: 'Map theme', summary: theme.name, help: 'Change how the map looks.', icon: Palette },
        ...(!hideMode ? [{ id: 'mode' as const, label: 'Map click selects', summary: mode, help: 'Choose what a click on the map selects.', icon: ModeIcon }] : []),
        { id: 'aspect', label: 'Aspect ratio', summary: aspect.label, help: 'Choose the shape of the video frame.', icon: RectangleHorizontal },
    ];
    const current = tools.find(({ id }) => id === visibleId);

    return (
        <div
            ref={root}
            className="relative"
            onPointerEnter={cancelClose}
            onPointerLeave={(event) => {
                if (event.pointerType !== 'mouse' || !visible || visible.pinned) return;
                cancelClose();
                closeTimer.current = setTimeout(() => {
                    if (!panel.current?.contains(document.activeElement)) {
                        setOpen((state) => state?.pinned ? state : null);
                    }
                }, 180);
            }}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(null);
            }}
        >
            <div className="mc-map-tools flex items-center" role="group" aria-label="Map controls">
                {tools.map(({ id, label, summary, icon: Icon }) => (
                    <button
                        key={id}
                        type="button"
                        onPointerEnter={(event) => showOnHover(id, event.pointerType)}
                        onClick={(event) => activate(id, event.detail === 0)}
                        aria-expanded={visibleId === id}
                        aria-controls={visibleId === id ? groupId : undefined}
                        aria-label={label}
                        data-tooltip={summary ? `${label}: ${summary}` : label}
                        data-popover={id}
                    >
                        <Icon size={18} aria-hidden="true" />
                    </button>
                ))}
            </div>
            {current && (
                <div className="mc-map-popover-bridge">
                    <div
                        ref={panel}
                        id={groupId}
                        aria-labelledby={`${groupId}-heading`}
                        role="group"
                        tabIndex={-1}
                        className="mc-control-popover mc-map-popover"
                        data-panel={current.id}
                    >
                        <header className="mc-map-popover-heading">
                            <span className="mc-map-popover-icon"><current.icon size={17} aria-hidden="true" /></span>
                            <div>
                                <h2 id={`${groupId}-heading`}>{current.label}</h2>
                                <p>{current.help}</p>
                            </div>
                        </header>
                        {current.id === 'search' && (
                            <PlaceSearch
                                disabled={!ready}
                                getCenter={getSearchCenter}
                                onSelect={(place) => { closeAfterSelection(); onSearchSelect(place); }}
                                onAdd={(place, name) => { closeAfterSelection(); onSearchAdd(place, name); }}
                            />
                        )}
                        {current.id === 'theme' && (
                            <ul className="mc-map-popover-list">
                                {themeOptions.map((option) => (
                                    <li key={option.id}>
                                        <button type="button" className="mc-map-option" aria-pressed={theme.id === option.id}
                                            onClick={() => { closeAfterSelection(); onThemeChange(option.id); }}>
                                            <span className="mc-map-swatches" aria-hidden="true">
                                                {[option.colors.land, option.colors.water, option.colors.roads].map((color, index) => (
                                                    <span key={index} style={{ backgroundColor: color }} />
                                                ))}
                                            </span>
                                            <span>{option.name}</span>
                                            {theme.id === option.id && <Check className="mc-map-option-check" size={16} aria-hidden="true" />}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {current.id === 'mode' && (
                            <ul className="mc-map-popover-list">
                                {selectionModes.map((option) => {
                                    const Icon = modeIcons[option];

                                    return (
                                        <li key={option}>
                                            <button type="button" className="mc-map-option" aria-pressed={mode === option}
                                                onClick={() => { closeAfterSelection(); onModeChange(option); }}>
                                                <Icon size={17} aria-hidden="true" />
                                                <span>{option}<small>{modeDescriptions[option]}</small></span>
                                                {mode === option && <Check className="mc-map-option-check" size={16} aria-hidden="true" />}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {current.id === 'aspect' && (
                            <div className="mc-aspect-options">
                                {aspectRatios.map((option) => {
                                    const selected = aspect.label === option.label;
                                    const scale = 28 / Math.max(option.width, option.height);

                                    return (
                                        <button key={option.label} type="button" aria-pressed={selected}
                                            onClick={() => { closeAfterSelection(); onAspectChange(option); }}>
                                            {selected && <Check className="mc-map-option-check" size={13} aria-hidden="true" />}
                                            <span className="mc-aspect-shape" aria-hidden="true">
                                                <span style={{ width: option.width * scale, height: option.height * scale }} />
                                            </span>
                                            <span>{option.name}</span>
                                            <small>{option.label}</small>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
