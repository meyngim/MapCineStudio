import { ArrowLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { captionPresets, entrances } from '@/data/story-styles';
import type { Callout, Destination, Entrance } from '@/types/project';
import OverlayTimingFields from './OverlayTimingFields';
import { useSidebarScroll } from './use-sidebar-scroll';

const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm';
const kinds: Callout['kind'][] = ['number', 'date', 'label'];

type CalloutPanelProps = {
    destinations: Destination[];
    destinationId?: string;
    callouts: Callout[];
    selected?: Callout;
    onDestination: (id: string) => void;
    onAdd: () => void;
    onSelect: (id: string) => void;
    onChange: (changes: Partial<Callout>) => void;
    onRemove: (id: string) => void;
    onBack: () => void;
};

export default function CalloutPanel({
    destinations, destinationId, callouts, selected, onDestination, onAdd, onSelect, onChange, onRemove, onBack,
}: CalloutPanelProps) {
    const panel = useSidebarScroll(selected?.id ?? 'list');
    const names = new Map(destinations.map(({ id, name }) => [id, name]));
    return (
        <section ref={panel} aria-label="Text on the map" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="font-display text-sm font-semibold">{selected ? 'Text details' : 'Text on the map'}</h2>
            {!selected && (destinations.length > 0 ? (
                <div className="grid gap-2">
                    <label className="grid gap-1 text-xs font-medium">Show text at
                        <select className={field} value={destinationId ?? ''} onChange={(event) => onDestination(event.target.value)}>
                            {destinations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                        </select>
                    </label>
                    <button type="button" onClick={onAdd} disabled={!destinationId}
                        className="flex min-h-9 items-center justify-center gap-1 rounded-md bg-teal-700 text-xs font-semibold hover:bg-teal-600 disabled:opacity-40">
                        <Plus size={14} aria-hidden="true" /> Add text
                    </button>
                </div>
            ) : <p className="text-xs text-slate-300">Click or tap the map to add text there.</p>)}
            {!selected && !callouts.length && destinations.length > 0 && <p className="text-xs text-slate-300">Choose a place above, or click the map to add text at a new place.</p>}
            {!selected && callouts.length > 0 && (
                <ul className="mc-sidebar-list grid gap-1.5">
                    {callouts.map(({ id, destinationId: anchor, text }) => (
                        <li key={id} className="flex min-w-0 gap-1">
                            <button type="button" onClick={() => onSelect(id)}
                                className="mc-sidebar-list-button min-w-0 flex-1 rounded-md border border-white/10 px-2 py-1 text-left hover:bg-white/10">
                                <span className="min-w-0">
                                    <span className="block wrap-break-word text-xs font-semibold">{text || 'Untitled text'}</span>
                                    <span className="block truncate text-[11px] text-slate-400">{names.get(anchor)}</span>
                                </span>
                                <ChevronRight size={15} aria-hidden="true" />
                            </button>
                            <button type="button" aria-label={`Remove text ${text || 'Untitled text'}`} onClick={() => onRemove(id)}
                                className="min-h-9 rounded-md border border-white/15 px-2 hover:bg-white/10"><Trash2 size={14} /></button>
                        </li>
                    ))}
                </ul>
            )}
            {selected && (
                <div className="grid gap-3">
                    <button type="button" onClick={onBack} className="mc-sidebar-text-back">
                        <ArrowLeft size={14} aria-hidden="true" /> Back to text list
                    </button>
                    <p className="mc-sidebar-detail-name">At {names.get(selected.destinationId) ?? 'selected place'}</p>
                    <label className="grid gap-1 text-xs font-medium">Text
                        <input className={field} placeholder="Type what to show, for example $2.4B trade" maxLength={140} value={selected.text}
                            onChange={(event) => onChange({ text: event.target.value })} />
                    </label>
                    <fieldset className="grid gap-1 text-xs font-medium">
                        <legend className="mb-1">How it looks</legend>
                        <div className="mc-caption-presets" role="radiogroup" aria-label="How the text looks">
                            {captionPresets.map(({ id, label, tip }) => (
                                <button key={id} type="button" role="radio" title={tip} data-preset={id}
                                    aria-checked={(selected.preset ?? 'tag') === id}
                                    onClick={() => onChange({ preset: id === 'tag' ? undefined : id })}>
                                    <span className="mc-caption-sample" aria-hidden="true"><i /></span>
                                    {label}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    {(selected.preset ?? 'tag') === 'tag' && (
                        <label className="grid gap-1 text-xs font-medium">Style of text
                            <select className={field} value={selected.kind} onChange={(event) => onChange({ kind: event.target.value as Callout['kind'] })}>
                                {kinds.map((kind) => <option key={kind} value={kind}>{kind.charAt(0).toUpperCase() + kind.slice(1)}</option>)}
                            </select>
                        </label>
                    )}
                    {(selected.preset ?? 'tag') !== 'tag' && (
                        <label className="grid gap-1 text-xs font-medium">How it appears
                            <select className={field} value={selected.entrance ?? 'fade'}
                                onChange={(event) => onChange({ entrance: event.target.value === 'fade' ? undefined : event.target.value as Entrance })}>
                                {entrances.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                            </select>
                        </label>
                    )}
                    <OverlayTimingFields key={selected.id} timing={selected} onChange={onChange} />
                </div>
            )}
        </section>
    );
}
