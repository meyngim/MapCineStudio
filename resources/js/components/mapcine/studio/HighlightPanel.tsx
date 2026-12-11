import { ArrowLeft, ChevronRight, MapPin, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { areaKm2 } from '@/data/boundaries';
import { pinLibrary } from '@/data/story-styles';
import type { CustomPin, Highlight } from '@/types/project';
import OverlayTimingFields from './OverlayTimingFields';
import { pinIcons } from './pin-icons';
import StoryColorField from './StoryColorField';
import { useSidebarScroll } from './use-sidebar-scroll';

export type HighlightMode = Highlight['source'] | 'pin' | 'idle';
export type PinDraft = Pick<CustomPin, 'type' | 'label' | 'color'>;
export const highlightModes = { country: 'Country', province: 'Province', district: 'District', circle: 'Circle', shape: 'Custom shape' } as const;
const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm';
const action = 'min-h-9 rounded-md border border-white/15 px-2 text-xs font-medium hover:bg-white/10 disabled:opacity-40';

type HighlightPanelProps = {
    mode: HighlightMode;
    highlights: Highlight[];
    selected?: Highlight;
    vertices: number;
    pins: CustomPin[];
    pinDraft: PinDraft;
    onModeChange: (mode: HighlightMode) => void;
    onPinDraft: (draft: PinDraft) => void;
    onSelect: (id: string) => void;
    onRemove: (id: string) => void;
    onChange: (changes: Partial<Highlight>) => void;
    onFinish: () => void;
    onCancel: () => void;
    onRemovePin: (id: string) => void;
    onBack: () => void;
};

export default function HighlightPanel({
    mode, highlights, selected, vertices, pins, pinDraft, onModeChange, onPinDraft,
    onSelect, onRemove, onChange, onFinish, onCancel, onRemovePin, onBack,
}: HighlightPanelProps) {
    const panel = useSidebarScroll(selected?.id ?? (mode === 'pin' ? 'pin' : 'list'));
    const geometry = selected?.geojson;
    const area = useMemo(() => geometry ? areaKm2(geometry) : 0, [geometry]);
    return (
        <section ref={panel} aria-label="Highlights" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="font-display text-sm font-semibold">{mode === 'pin' ? 'Place a pin' : selected ? 'Highlight details' : 'Highlights'}</h2>
            {(mode === 'pin' || selected) && <button type="button" onClick={onBack} className="mc-sidebar-text-back">
                <ArrowLeft size={14} aria-hidden="true" /> Back to highlights
            </button>}
            {!selected && mode !== 'pin' && <div className="mc-highlight-actions">
                <label className="grid gap-1 text-xs font-medium">
                    Area type
                    <select className={field} value={mode} onChange={(event) => onModeChange(event.target.value as HighlightMode)}>
                        <option value="idle">Choose an area type</option>
                        {Object.entries(highlightModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
                <button type="button" onClick={() => onModeChange('pin')} className={`${action} self-end whitespace-nowrap`}>
                    <MapPin size={13} className="mr-1 inline" aria-hidden="true" /> Add pin
                </button>
            </div>}
            {!selected && !highlights.length && mode === 'idle' && <p className="text-xs text-slate-300">Choose a type, then click the map to add an area.</p>}

            {mode === 'pin' && (
                <div className="grid gap-2">
                    <p className="text-xs text-slate-300">Set up the pin, then click the map to place it.</p>
                    <fieldset className="grid gap-1 text-xs">
                        <legend className="mb-1">Pin icon</legend>
                        <div className="mc-pin-grid" role="radiogroup" aria-label="Pin icon">
                            {pinLibrary.map(({ type, label }) => {
                                const Icon = pinIcons[type];
                                return (
                                    <button key={type} type="button" role="radio" aria-checked={pinDraft.type === type} aria-label={label} title={label}
                                        onClick={() => onPinDraft({ ...pinDraft, type })}>
                                        <Icon size={17} aria-hidden="true" style={{ color: pinDraft.type === type ? pinDraft.color : undefined }} />
                                    </button>
                                );
                            })}
                        </div>
                    </fieldset>
                    <label className="grid gap-1 text-xs">Pin label
                        <input className={field} placeholder="Optional label" maxLength={80} value={pinDraft.label} onChange={(event) => onPinDraft({ ...pinDraft, label: event.target.value })} />
                    </label>
                    <StoryColorField label="Pin color" color={pinDraft.color} onChange={(color) => onPinDraft({ ...pinDraft, color })} />
                </div>
            )}
            {!selected && mode === 'shape' && vertices > 0 && (
                <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={action} disabled={vertices < 3} onClick={onFinish}>Finish shape</button>
                    <button type="button" className={action} onClick={onCancel}>Cancel shape</button>
                </div>
            )}

            {!selected && mode !== 'pin' && highlights.length > 0 && (
                <ul className="mc-sidebar-list grid gap-1.5">
                    {highlights.map(({ id, name, fillColor }) => (
                        <li key={id} className="flex min-w-0 gap-1">
                            <button type="button" onClick={() => onSelect(id)}
                                className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-white/10 px-2 py-1.5 text-left text-xs hover:bg-white/10 aria-pressed:border-teal-400">
                                <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: fillColor }} aria-hidden="true" />
                                <span className="min-w-0 flex-1 wrap-break-word">{name}</span><ChevronRight size={14} aria-hidden="true" />
                            </button>
                            <button type="button" aria-label={`Remove highlight ${name}`} className={action} onClick={() => onRemove(id)}><Trash2 size={14} /></button>
                        </li>
                    ))}
                </ul>
            )}
            {selected && mode !== 'pin' && (
                <div className="grid gap-3">
                    <p className="mc-sidebar-detail-name">{selected.name}</p>
                    {area > 0 && <p className="text-xs tabular-nums text-teal-200">{Math.round(area).toLocaleString()} km²</p>}
                    <StoryColorField label="Fill color" color={selected.fillColor} onChange={(fillColor) => onChange({ fillColor })} />
                    <label className="grid gap-1 text-xs">Fill opacity <span className="sr-only">in percent</span>
                        <input type="range" className="w-full accent-teal-400" min={0} max={100} value={Math.round(selected.fillOpacity * 100)}
                            onChange={(event) => onChange({ fillOpacity: event.target.valueAsNumber / 100 })} />
                    </label>
                    <StoryColorField label="Border color" color={selected.borderColor} onChange={(borderColor) => onChange({ borderColor })} />
                    <label className="grid gap-1 text-xs">Border width · {selected.borderWidth} px
                        <input type="range" className="w-full accent-teal-400" min={0} max={12} value={selected.borderWidth}
                            onChange={(event) => onChange({ borderWidth: event.target.valueAsNumber })} />
                    </label>
                    {selected.source === 'circle' && (
                        <label className="grid gap-1 text-xs">Radius · {selected.radiusKm} km
                            <input type="range" aria-label="Radius in km" className="w-full accent-teal-400" min={1} max={1000} value={selected.radiusKm}
                                onChange={(event) => onChange({ radiusKm: event.target.valueAsNumber })} />
                        </label>
                    )}
                    {selected.source === 'shape' && <p className="text-xs text-slate-300">Drag a vertex on the map to resize the shape.</p>}
                    <OverlayTimingFields key={selected.id} timing={selected} onChange={onChange} />
                </div>
            )}
            {!selected && mode !== 'pin' && pins.length > 0 && (
                <div className="grid gap-1 border-t border-white/10 pt-2">
                    <h3 className="text-xs font-semibold">Custom pins</h3>
                    <ul className="mc-sidebar-list grid gap-1.5">
                        {pins.map(({ id, label, type }) => (
                            <li key={id} className="flex items-center justify-between gap-1 text-xs">
                                <span className="min-w-0 truncate">{label || type}</span>
                                <button type="button" aria-label={`Remove pin ${label || type}`} className={action} onClick={() => onRemovePin(id)}><Trash2 size={14} /></button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
