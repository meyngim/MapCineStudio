import { Check, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { formatCoordinates } from '@/data/map';
import { templates } from '@/data/templates';
import { useUiText } from '@/stores/editor-preferences';
import { useStudioStore } from '@/stores/studio-store';
import PlaceSearch from './PlaceSearch';

type MakeItYoursPanelProps = { onSwapped: (id: string) => void };

// After a template loads (V5): one row per placeholder place. Replace one by
// searching, and the template restyles itself around the new place.
export default function MakeItYoursPanel({ onSwapped }: MakeItYoursPanelProps) {
    const state = useStudioStore((store) => store.makeItYours);
    const destinations = useStudioStore((store) => store.destinations);
    const swapStop = useStudioStore((store) => store.swapStop);
    const finish = useStudioStore((store) => store.finishMakeItYours);
    const [editing, setEditing] = useState<string | undefined>(destinations[0]?.id);
    const t = useUiText();
    if (!state) return null;
    const template = templates.find(({ id }) => id === state.templateId);
    const left = destinations.filter(({ id }) => !state.swapped.includes(id)).length;

    return (
        <section aria-label="Make it yours" className="mc-make-yours grid gap-3 rounded-xl border p-3" data-testid="make-it-yours">
            <div>
                <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold"><Sparkles size={15} aria-hidden="true" /> {t('Make it yours')}</h2>
                <p className="mt-1 text-xs text-[var(--mc-muted)]">
                    {template ? `${template.name}: ` : ''}replace each place with your own. Captions, titles and highlights follow.
                </p>
            </div>
            <ol className="grid gap-2">
                {destinations.map(({ id, name }, index) => {
                    const done = state.swapped.includes(id);
                    return (
                        <li key={id} className="mc-make-yours-row" data-done={done}>
                            <div className="flex items-center gap-2">
                                <span className="mc-strip-number" aria-hidden="true">{done ? <Check size={13} /> : index + 1}</span>
                                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
                                <button type="button" className="mc-make-yours-replace" aria-expanded={editing === id}
                                    aria-label={`Replace place ${index + 1}, ${name}`}
                                    onClick={() => setEditing(editing === id ? undefined : id)}>
                                    {t(done ? 'Change' : 'Replace')}
                                </button>
                            </div>
                            {editing === id && (
                                <PlaceSearch
                                    key={id}
                                    quickAdd
                                    autoFocus
                                    label={`New place for ${name}`}
                                    placeholder="Search your place or paste coordinates"
                                    disabled={false}
                                    getCenter={() => undefined}
                                    onSelect={() => {}}
                                    onAdd={(place, found) => {
                                        const [lng, lat] = place.geometry.coordinates;
                                        swapStop(id, { name: found || place.properties.name || formatCoordinates(lng, lat), lng, lat });
                                        onSwapped(id);
                                        const next = destinations.find((stop, position) => position > index && !state.swapped.includes(stop.id));
                                        setEditing(next?.id);
                                    }}
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
            <button type="button" className="mc-make-yours-done" onClick={finish}>
                {left === 0 ? t('Done') : `Keep the other ${left === 1 ? 'place' : `${left} places`} and finish`}
            </button>
        </section>
    );
}
