import { LayoutTemplate, MapPin } from 'lucide-react';
import { poipetTemplateId, templates } from '@/data/templates';
import type { PlaceResult } from '@/data/map';
import PlaceSearch from './PlaceSearch';

// Shown over the map when a project has no stops yet. The goal is that a
// first-time user sees one question ("Where to first?") and one way to start
// from an example, with no other controls competing for attention.
type StartScreenProps = {
    onAddPlace: (place: PlaceResult, name?: string) => void;
    onUseTemplate: (templateId: string) => void;
};

// The Poipet Insider template is a channel-specific preview, not a general starter.
const starters = templates.filter(({ id }) => id !== poipetTemplateId);

export default function StartScreen({ onAddPlace, onUseTemplate }: StartScreenProps) {
    return (
        <div className="mc-start" data-testid="start-screen">
            <div className="mc-start-card mc-studio-dialog">
                <p className="mc-start-kicker"><MapPin size={14} aria-hidden="true" /> New map video</p>
                <h2 className="mc-start-title">Where to first?</h2>
                <p className="mc-start-lede">Search for a place. Add a second one and MapCine flies the camera between them.</p>
                <PlaceSearch
                    quickAdd
                    autoFocus
                    label="Where to first?"
                    placeholder="Try Phnom Penh, Tokyo, or Paris"
                    disabled={false}
                    getCenter={() => undefined}
                    onSelect={() => {}}
                    onAdd={(place, name) => onAddPlace(place, name)}
                />
                <div className="mc-start-divider"><span>or start from an example</span></div>
                <ul className="mc-start-templates" aria-label="Example maps">
                    {starters.map((template) => (
                        <li key={template.id}>
                            <button type="button" onClick={() => onUseTemplate(template.id)}>
                                <LayoutTemplate size={15} aria-hidden="true" />
                                <span className="mc-start-template-name">{template.name}</span>
                                <span className="mc-start-template-meta">{template.meta}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
