import { LayoutTemplate, MapPin } from 'lucide-react';
import { useState } from 'react';
import { templates } from '@/data/templates';
import type { PlaceResult } from '@/data/map';
import { useUiText } from '@/stores/editor-preferences';
import PlaceSearch from './PlaceSearch';
import TemplatePreview from './TemplatePreview';
import TemplatesPicker from './TemplatesPicker';

// Shown over the map when a project has no stops yet. The goal is that a
// first-time user sees one question ("Where to first?") and one way to start
// from an example, with no other controls competing for attention.
type StartScreenProps = {
    onAddPlace: (place: PlaceResult, name?: string) => void;
    onUseTemplate: (templateId: string) => void;
    // Called after the gallery itself loaded a template.
    onTemplateLoaded: (templateId: string) => void;
};

// One starter per audience; the full gallery is one click away.
const featuredIds = ['city-break', 'breaking-news', 'supply-chain', 'property-tour', 'history-route'];
const starters = featuredIds.flatMap((id) => templates.filter((template) => template.id === id));

export default function StartScreen({ onAddPlace, onUseTemplate, onTemplateLoaded }: StartScreenProps) {
    const [browsing, setBrowsing] = useState(false);
    const t = useUiText();
    return (
        <div className="mc-start" data-testid="start-screen">
            <div className="mc-start-card mc-studio-dialog">
                <p className="mc-start-kicker"><MapPin size={14} aria-hidden="true" /> {t('New map video')}</p>
                <h2 className="mc-start-title">{t('Where to first?')}</h2>
                <p className="mc-start-lede">{t('Search for a place. Add a second one and MapCine flies the camera between them.')}</p>
                <PlaceSearch
                    quickAdd
                    autoFocus
                    label={t('Where to first?')}
                    placeholder={t('Try Phnom Penh, Tokyo, or Paris')}
                    disabled={false}
                    getCenter={() => undefined}
                    onSelect={() => {}}
                    onAdd={(place, name) => onAddPlace(place, name)}
                />
                <div className="mc-start-divider"><span>{t('or start from a template')}</span></div>
                <ul className="mc-start-templates" aria-label="Example maps">
                    {starters.map((template) => (
                        <li key={template.id}>
                            <button type="button" onClick={() => onUseTemplate(template.id)}>
                                <TemplatePreview project={template.project} />
                                <span className="mc-start-template-name">{template.name}</span>
                                <span className="mc-start-template-meta">{template.category} · {template.meta}</span>
                            </button>
                        </li>
                    ))}
                </ul>
                <button type="button" className="mc-start-browse" onClick={() => setBrowsing(true)}>
                    <LayoutTemplate size={15} aria-hidden="true" /> Browse all {templates.length} templates
                </button>
            </div>
            {browsing && <TemplatesPicker onClose={() => setBrowsing(false)} onTemplateLoaded={onTemplateLoaded} />}
        </div>
    );
}
