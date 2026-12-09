import { ArrowLeft, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { builtInThemes, colorFields, layerFields } from '@/data/themes';
import type { BuiltInTheme, CustomTheme, CustomThemeDraft, MapThemeColors, ThemeLayers, VectorThemeBase } from '@/data/themes';
import StoryColorField from './StoryColorField';
import { useSidebarScroll } from './use-sidebar-scroll';

type ThemePanelProps = {
    selected: BuiltInTheme | CustomTheme;
    customThemes: CustomTheme[];
    layers: ThemeLayers;
    storageUnavailable: boolean;
    terrainError: boolean;
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
    onPreview: (draft?: CustomThemeDraft) => void;
    onSave: (draft: CustomThemeDraft, id?: string) => void;
    onLayer: (key: keyof ThemeLayers, checked: boolean) => void;
};

const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm text-white';

export default function ThemePanel({
    selected, customThemes, layers, storageUnavailable, terrainError,
    onSelect, onDelete, onPreview, onSave, onLayer,
}: ThemePanelProps) {
    const custom = customThemes.find(({ id }) => id === selected.id);
    const [builderOpen, setBuilderOpen] = useState(false);
    const panel = useSidebarScroll(builderOpen ? 'builder' : 'list');
    const [name, setName] = useState(custom?.name ?? '');
    const [colors, setColors] = useState(selected.base === 'satellite' ? builtInThemes.find(({ id }) => id === 'minimal')?.colors ?? selected.colors : selected.colors);
    const [base, setBase] = useState<VectorThemeBase>(selected.base === 'dark' ? 'dark' : 'light');
    const satellite = selected.base === 'satellite';
    const trimmed = name.trim();
    const duplicate = [...builtInThemes, ...customThemes].some((theme) =>
        theme.id !== custom?.id && theme.name.toLowerCase() === trimmed.toLowerCase());

    function applyDraft(nextColors: MapThemeColors, nextBase: VectorThemeBase) {
        setColors(nextColors);
        setBase(nextBase);
        onPreview({ colors: nextColors, base: nextBase, name: trimmed });
    }

    function closeBuilder() {
        setBuilderOpen(false);
        setName(custom?.name ?? '');
        setColors(satellite ? builtInThemes.find(({ id }) => id === 'minimal')?.colors ?? selected.colors : selected.colors);
        setBase(selected.base === 'dark' ? 'dark' : 'light');
        onPreview(undefined);
    }

    return (
        <section ref={panel} aria-label="Themes" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="font-display text-sm font-semibold">{builderOpen ? 'Custom map theme' : 'Themes'}</h2>
            {!builderOpen && <>
            <ul aria-label="Theme presets" className="mc-sidebar-list grid gap-1.5">
                {[...builtInThemes, ...customThemes].map((theme) => (
                    <li key={theme.id} className="flex min-w-0 gap-1">
                        <button type="button" aria-pressed={selected.id === theme.id} onClick={() => onSelect(theme.id)}
                            className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-white/10 px-2 text-left text-xs hover:bg-white/10 aria-pressed:border-teal-400 aria-pressed:bg-teal-400/10">
                            <span aria-hidden="true" className="flex shrink-0 overflow-hidden rounded-sm border border-white/20">
                                {[theme.colors.land, theme.colors.water, theme.colors.roads].map((color, index) => (
                                    <span key={index} className="size-3" style={{ backgroundColor: color }} />
                                ))}
                            </span>
                            <span className="min-w-0 flex-1 truncate" title={theme.name}>{theme.name}</span>
                            {selected.id === theme.id && <Check size={13} className="shrink-0 text-teal-200" aria-hidden="true" />}
                        </button>
                        {theme.id.startsWith('custom-') && (
                            <button type="button" onClick={() => onDelete(theme.id)} aria-label={`Delete theme ${theme.name}`}
                                className="grid min-h-9 w-9 shrink-0 place-items-center rounded-md border border-white/10 hover:bg-white/10">
                                <Trash2 size={14} aria-hidden="true" />
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            <button type="button" onClick={() => setBuilderOpen(true)} className="mc-sidebar-secondary">
                {custom ? <Pencil size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                {custom ? 'Edit custom theme' : 'Create custom theme'}
            </button>
            </>}

            {builderOpen && <form className="grid gap-3" onSubmit={(event) => {
                event.preventDefault();
                if (trimmed && !duplicate) {
                    setBuilderOpen(false);
                    onSave({ name: trimmed, colors, base }, custom?.id);
                }
            }}>
                <button type="button" onClick={closeBuilder} className="mc-sidebar-text-back">
                    <ArrowLeft size={14} aria-hidden="true" /> Back to themes
                </button>
                <p className="text-xs text-slate-300">Try colors on the map, then save your theme.</p>
                <fieldset className="grid min-w-0 gap-2.5">
                    <label className="grid gap-1 text-xs font-medium">
                        Theme name
                        <input className={field} placeholder="e.g. Mekong at dusk" maxLength={52} value={name} onChange={(event) => setName(event.currentTarget.value)} />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">
                        Vector base
                        <select className={field} value={base} onChange={(event) => applyDraft(colors, event.currentTarget.value as VectorThemeBase)}>
                            <option value="light">Light</option>
                            <option value="dark">Dark</option>
                        </select>
                    </label>
                    {(Object.entries(colorFields) as [keyof MapThemeColors, string][]).map(([key, label]) => (
                        <StoryColorField key={key} label={label + ' color'} color={colors[key]} onChange={(color) => applyDraft({ ...colors, [key]: color }, base)} />
                    ))}
                    <button type="submit" disabled={!trimmed || duplicate}
                        className="min-h-9 rounded-md bg-teal-700 px-2 text-xs font-semibold hover:bg-teal-600 disabled:opacity-50">
                        {custom ? 'Save changes' : 'Save theme'}
                    </button>
                </fieldset>
                {duplicate && <p role="status" className="text-xs text-amber-200">Choose a different theme name.</p>}
                {storageUnavailable && <p role="status" className="text-xs text-amber-200">Browser storage is unavailable. Theme changes last until you reload.</p>}
            </form>}

            {!builderOpen && <fieldset className="grid gap-2 border-t border-white/10 pt-3">
                <legend className="pr-2 text-xs font-semibold">Layers</legend>
                {(Object.entries(layerFields) as [keyof ThemeLayers, string][]).map(([key, label]) => (
                    <label key={key} className="flex min-h-7 items-center gap-2 text-xs has-disabled:opacity-45">
                        <input type="checkbox" className="size-4 accent-teal-400" disabled={satellite && key !== 'terrain'}
                            checked={!(satellite && key !== 'terrain') && layers[key]} onChange={(event) => onLayer(key, event.currentTarget.checked)} />
                        {label}
                    </label>
                ))}
                {terrainError && <p role="status" className="text-xs text-amber-200">Terrain tiles could not load. Terrain is off.</p>}
            </fieldset>}
        </section>
    );
}
