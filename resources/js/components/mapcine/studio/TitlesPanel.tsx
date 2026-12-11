import { defaultCard, storyFonts, textStyle, textStyles } from '@/data/story-styles';
import type { SceneTransition, StoryCard } from '@/types/project';
import { useStudioStore } from '@/stores/studio-store';
import BrandSection from './BrandSection';
import StoryColorField from './StoryColorField';
import { useSidebarScroll } from './use-sidebar-scroll';

const field = 'min-h-9 min-w-0 rounded-md border border-white/15 bg-[#0D1512] px-2 text-sm';

const transitions: { id: SceneTransition; label: string; tip: string }[] = [
    { id: 'none', label: 'None', tip: 'The camera flies straight from place to place' },
    { id: 'fade', label: 'Fade', tip: 'A quick fade through a colour as each scene starts' },
    { id: 'wipe', label: 'Wipe', tip: 'A colour panel sweeps across as each scene starts' },
];

type CardEditorProps = { kind: 'title' | 'end'; card?: StoryCard; projectTitle: string; onChange: (card: StoryCard | undefined, group?: string) => void };

function CardEditor({ kind, card, projectTitle, onChange }: CardEditorProps) {
    const name = kind === 'title' ? 'Title card' : 'End card';
    const on = !!card?.enabled;
    const edit = (changes: Partial<StoryCard>, group?: string) => card && onChange({ ...card, ...changes }, group);
    return (
        <section className="mc-titles-card" aria-label={name}>
            <label className="mc-titles-switch">
                <input type="checkbox" checked={on}
                    onChange={(event) => onChange(event.target.checked ? { ...(card ?? defaultCard(kind, projectTitle)), enabled: true } : card && { ...card, enabled: false })} />
                <span>{name}</span>
                <small>{kind === 'title' ? 'Shows over the opening' : 'Shows over the last place'}</small>
            </label>
            {on && card && (
                <div className="grid gap-2.5">
                    <label className="grid gap-1 text-xs font-medium">{kind === 'title' ? 'Title' : 'Main line'}
                        <input className={field} maxLength={120} value={card.title} onChange={(event) => edit({ title: event.target.value }, `${kind}-title`)} />
                    </label>
                    <label className="grid gap-1 text-xs font-medium">Second line
                        <input className={field} maxLength={160} placeholder={kind === 'title' ? 'For example: A week in Cambodia' : 'For example: @yourchannel'}
                            value={card.subtitle} onChange={(event) => edit({ subtitle: event.target.value }, `${kind}-subtitle`)} />
                    </label>
                    <fieldset className="grid gap-1 text-xs font-medium">
                        <legend className="mb-1">Text style</legend>
                        <div className="mc-text-styles" role="radiogroup" aria-label={`${name} text style`}>
                            {textStyles.map((style) => (
                                <button key={style.id} type="button" role="radio" aria-checked={card.style === style.id}
                                    onClick={() => edit({ style: style.id, font: undefined })} data-plate={style.plate}>
                                    <span style={{
                                        fontFamily: `"${storyFonts.find(({ id }) => id === style.font)?.family}", Inter, sans-serif`,
                                        fontWeight: style.weight, fontStyle: style.italic ? 'italic' : undefined,
                                        textTransform: style.upper ? 'uppercase' : undefined, letterSpacing: `${style.tracking}em`,
                                    }}>Aa</span>
                                    {style.label}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1 text-xs font-medium">Font
                            <select className={field} value={card.font ?? textStyle(card.style).font} onChange={(event) => edit({ font: event.target.value as StoryCard['font'] })}>
                                {storyFonts.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                            </select>
                        </label>
                        <label className="grid gap-1 text-xs font-medium">Size
                            <select className={field} value={card.size} onChange={(event) => edit({ size: event.target.value as StoryCard['size'] })}>
                                <option value="small">Small</option>
                                <option value="medium">Medium</option>
                                <option value="large">Large</option>
                            </select>
                        </label>
                        <label className="grid gap-1 text-xs font-medium">Background
                            <select className={field} value={card.background} onChange={(event) => edit({ background: event.target.value as StoryCard['background'] })}>
                                <option value="dim">Darken the map</option>
                                <option value="solid">Solid colour</option>
                                <option value="clear">None</option>
                            </select>
                        </label>
                        <label className="grid gap-1 text-xs font-medium">Shows for
                            <select className={field} value={card.seconds} onChange={(event) => edit({ seconds: Number(event.target.value) })}>
                                {[2, 3, 4, 5, 6].map((seconds) => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
                            </select>
                        </label>
                    </div>
                    <StoryColorField label="Text colour" color={card.color} onChange={(color) => edit({ color }, `${kind}-color`)} />
                    {card.background !== 'clear' && (
                        <StoryColorField label="Background colour" color={card.backgroundColor} onChange={(backgroundColor) => edit({ backgroundColor }, `${kind}-bg`)} />
                    )}
                </div>
            )}
        </section>
    );
}

// Title and end cards, and the transition between scenes (V4).
export default function TitlesPanel() {
    const story = useStudioStore((state) => state.story);
    const title = useStudioStore((state) => state.title);
    const changeStory = useStudioStore((state) => state.changeStory);
    const panel = useSidebarScroll('titles');
    const transition = story?.transition ?? 'none';
    return (
        <section ref={panel} aria-label="Titles" className="grid min-w-0 gap-3 rounded-xl border border-white/10 bg-[#12211C] p-3 text-white">
            <h2 className="font-display text-sm font-semibold">Titles and branding</h2>
            <CardEditor kind="title" card={story?.titleCard} projectTitle={title === 'Untitled map' ? 'My trip' : title}
                onChange={(titleCard, group) => changeStory((current) => ({ ...current, titleCard }), group)} />
            <CardEditor kind="end" card={story?.endCard} projectTitle={title}
                onChange={(endCard, group) => changeStory((current) => ({ ...current, endCard }), group)} />
            <fieldset className="grid gap-1.5 text-xs font-medium">
                <legend className="mb-1">Between scenes</legend>
                <div className="mc-transition-choices" role="radiogroup" aria-label="Transition between scenes">
                    {transitions.map(({ id, label, tip }) => (
                        <button key={id} type="button" role="radio" aria-checked={transition === id} title={tip} data-transition={id}
                            onClick={() => changeStory((current) => ({ ...current, transition: id }))}>
                            <span className="mc-transition-sample" aria-hidden="true"><i /></span>
                            {label}
                        </button>
                    ))}
                </div>
                {transition !== 'none' && (
                    <StoryColorField label="Transition colour" color={story?.transitionColor ?? '#0d1512'}
                        onChange={(transitionColor) => changeStory((current) => ({ ...current, transitionColor }), 'transition-color')} />
                )}
            </fieldset>
            <BrandSection />
        </section>
    );
}
