import { ArrowLeft, Car, ChevronRight, Footprints, Plane, Ship, TrainFront, X } from 'lucide-react';
import { useState } from 'react';
import { durationLimits, lineStyles, travelDefaults, travelModes } from '@/data/routes';
import StoryColorField from './StoryColorField';
import { useSidebarScroll } from './use-sidebar-scroll';
import type { Destination, LineStyle, MovingIcon, RouteChanges, RouteSegment, TravelMode } from '@/types/project';

const tabs = ['General', 'Line', 'Icon'] as const;
const iconChoices = [
    { value: 'plane', label: 'Plane', icon: Plane },
    { value: 'car', label: 'Car', icon: Car },
    { value: 'footprints', label: 'Footprints', icon: Footprints },
    { value: 'ship', label: 'Ship', icon: Ship },
    { value: 'train', label: 'Train', icon: TrainFront },
    { value: 'none', label: 'None', icon: X },
] satisfies { value: MovingIcon; label: string; icon: typeof Plane }[];

const inputClass = 'min-h-9 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm text-white';

type RoutePanelProps = {
    destinations: Destination[];
    routes: RouteSegment[];
    selected?: RouteSegment;
    routingStatus?: 'pending' | 'fallback';
    onSelect: (id: string) => void;
    onBack?: () => void;
    onChange: (id: string, changes: RouteChanges) => void;
};

export default function RoutePanel({ destinations, routes, selected, routingStatus, onSelect, onBack, onChange }: RoutePanelProps) {
    const panel = useSidebarScroll(selected?.id ?? 'list');
    const [tab, setTab] = useState<(typeof tabs)[number]>('General');
    const [durationDraft, setDurationDraft] = useState<string | null>(null);
    const names = new Map(destinations.map(({ id, name }) => [id, name]));
    const isMove = selected?.kind === 'Move';
    const activeTab = isMove ? 'General' : tab;
    const minimumDuration = Math.min(durationLimits.min, selected?.duration ?? durationLimits.min);
    const maximumDuration = Math.max(durationLimits.max, Math.ceil(selected?.duration ?? durationLimits.max));

    return (
        <section ref={panel} aria-label="Routes" className="min-w-0 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="mb-2 font-display text-sm font-semibold">{selected ? 'Route details' : 'Routes'}</h2>
            {selected && onBack && <button className="mc-sidebar-text-back" type="button" onClick={onBack}>
                <ArrowLeft size={14} aria-hidden="true" /> Back to routes
            </button>}
            {routes.length === 0 && <p className="text-sm text-slate-300">Add two destinations to create a route.</p>}
            {!selected && <ul className="mc-sidebar-list grid gap-1.5">
                {routes.map((route) => (
                    <li key={route.id}>
                        <button
                            type="button"
                            onClick={() => { setTab('General'); onSelect(route.id); }}
                            className="mc-sidebar-list-button w-full rounded-md border border-white/10 px-2 py-1.5 text-left hover:bg-white/10"
                        >
                            <span className="min-w-0">
                                <span className="block wrap-break-word text-sm">{names.get(route.fromId)} → {names.get(route.toId)}</span>
                                <span className="block text-xs text-slate-300">{route.kind === 'Move' ? 'Move' : route.travelMode} · {Number(route.duration.toFixed(3))}s</span>
                            </span>
                            <ChevronRight size={15} aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ul>}
            {selected && (
                <div className="mt-2 space-y-3">
                    <p className="mc-sidebar-detail-name">{names.get(selected.fromId)} → {names.get(selected.toId)}</p>
                    {!isMove && <div role="tablist" aria-label="Route settings" className="mc-sidebar-tabs grid grid-cols-3 gap-1">
                        {tabs.map((name, index) => (
                            <button
                                key={name}
                                type="button"
                                role="tab"
                                id={`route-tab-${name}`}
                                aria-selected={activeTab === name}
                                aria-controls="route-settings"
                                tabIndex={activeTab === name ? 0 : -1}
                                onKeyDown={(event) => {
                                    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                                    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1)
                                        : offset ? tabs[(index + offset + tabs.length) % tabs.length] : undefined;
                                    if (!next) return;
                                    event.preventDefault();
                                    setTab(next);
                                    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('#route-tab-' + next)?.focus();
                                }}
                                onClick={() => setTab(name)}
                                className="rounded-md px-1 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 aria-selected:bg-teal-400/15 aria-selected:text-teal-200"
                            >
                                {name}
                            </button>
                        ))}
                    </div>}
                    <div id="route-settings" role={isMove ? undefined : "tabpanel"} aria-labelledby={isMove ? undefined : "route-tab-" + activeTab} className="space-y-3 text-sm">
                        {activeTab === 'General' && (
                            <>
                                <label className="grid gap-1">
                                    Segment type
                                    <select
                                        className={inputClass}
                                        value={selected.kind}
                                        onChange={(event) => onChange(selected.id, { kind: event.target.value as RouteSegment['kind'] })}
                                    >
                                        <option value="Route">Route with a path</option>
                                        <option value="Move">Camera move only</option>
                                    </select>
                                </label>
                                {!isMove && (
                                    <label className="grid gap-1">
                                        Travel mode
                                        <select
                                            className={inputClass}
                                            value={selected.travelMode}
                                            onChange={(event) => {
                                                const travelMode = event.target.value as TravelMode;
                                                setDurationDraft(null);
                                                onChange(selected.id, { travelMode, ...travelDefaults[travelMode] });
                                            }}
                                        >
                                            {travelModes.map((mode) => <option key={mode}>{mode}</option>)}
                                        </select>
                                    </label>
                                )}
                                <div className="grid gap-1">
                                    <span>Duration (seconds)</span>
                                    <div className="mc-sidebar-range-pair">
                                        <input
                                            aria-label="Duration slider"
                                            className="min-w-16 flex-1 accent-teal-400"
                                            type="range"
                                            {...durationLimits}
                                            min={minimumDuration}
                                            max={maximumDuration}
                                            value={selected.duration}
                                            onChange={(event) => onChange(selected.id, { duration: event.target.valueAsNumber })}
                                        />
                                        <input
                                            aria-label="Duration in seconds"
                                            className={`${inputClass} min-w-0 w-full`}
                                            type="number"
                                            min={minimumDuration}
                                            max={maximumDuration}
                                            step="any"
                                            value={durationDraft ?? Number(selected.duration.toPrecision(10))}
                                            onChange={(event) => setDurationDraft(event.target.value)}
                                            onBlur={(event) => {
                                                const duration = event.currentTarget.valueAsNumber;
                                                if (durationDraft !== null && Number.isFinite(duration) && duration >= minimumDuration && duration <= maximumDuration && duration !== selected.duration) {
                                                    onChange(selected.id, { duration });
                                                }
                                                setDurationDraft(null);
                                            }}
                                            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                                        />
                                    </div>
                                </div>
                            </>
                        )}
                        {activeTab === 'Line' && (
                            <>
                                <label className="flex items-center justify-between gap-2">
                                    Show line
                                    <input
                                        className="size-4 accent-teal-400"
                                        type="checkbox"
                                        checked={selected.showLine}
                                        onChange={(event) => onChange(selected.id, { showLine: event.target.checked })}
                                    />
                                </label>
                                <label className="grid gap-1">
                                    Line style
                                    <select
                                        className={inputClass}
                                        value={selected.lineStyle}
                                        onChange={(event) => onChange(selected.id, { lineStyle: event.target.value as LineStyle })}
                                    >
                                        {lineStyles.map((style) => <option key={style}>{style}</option>)}
                                    </select>
                                </label>
                                <StoryColorField label="Line color" color={selected.lineColor}
                                    onChange={(lineColor) => onChange(selected.id, { lineColor })} />
                                <label className="grid gap-1">
                                    <span>Line width <span className="text-slate-300">{selected.lineWidth}px</span></span>
                                    <input
                                        className="w-full accent-teal-400"
                                        type="range"
                                        min={1}
                                        max={12}
                                        value={selected.lineWidth}
                                        onChange={(event) => onChange(selected.id, { lineWidth: event.target.valueAsNumber })}
                                    />
                                </label>
                            </>
                        )}
                        {activeTab === 'Icon' && (
                            <div className="mc-sidebar-icon-grid" role="group" aria-label="Moving icon">
                                {iconChoices.map(({ value, label, icon: Icon }) => (
                                    <button
                                        key={value}
                                        title={label}
                                        type="button"
                                        aria-label={label}
                                        aria-pressed={selected.movingIcon === value}
                                        onClick={() => onChange(selected.id, { movingIcon: value })}
                                        className="mc-sidebar-icon-choice rounded-md border border-white/10 hover:bg-white/10 aria-pressed:border-teal-400 aria-pressed:text-teal-200"
                                    >
                                        <Icon size={17} aria-hidden="true" />
                                        <span>{label}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    {routingStatus === 'pending' && <p role="status" className="text-xs text-slate-300">Finding a route with OSRM…</p>}
                    {routingStatus === 'fallback' && <p role="status" className="text-xs text-amber-200">OSRM could not find a route. Showing a straight line.</p>}
                    {!isMove && (selected.travelMode === 'Sail' || selected.travelMode === 'Transit') && (
                        <p className="text-xs text-slate-300">Showing a great-circle preview.</p>
                    )}
                </div>
            )}
        </section>
    );
}
