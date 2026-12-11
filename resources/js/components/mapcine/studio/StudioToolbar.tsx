import { Clapperboard, Layers, MapPin, Music, Palette, Route as RouteIcon, Type, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useUiText } from '@/stores/editor-preferences';

export type StudioToolId = 'place' | 'camera' | 'route' | 'highlight' | 'callout' | 'titles' | 'music' | 'theme';

type StudioTool = {
    id: StudioToolId;
    label: string;
    tip: string;
    icon: LucideIcon;
};

// The tool ids are internal; labels use plain words and the tip names the
// technical idea for people who already know it.
const tools: StudioTool[] = [
    { id: 'place', label: 'Add place', tip: 'Add places (stops)', icon: MapPin },
    { id: 'camera', label: 'Scenes', tip: 'Scenes: frame each place (camera)', icon: Video },
    { id: 'route', label: 'Route', tip: 'How you travel between places', icon: RouteIcon },
    { id: 'highlight', label: 'Highlight', tip: 'Highlight areas and add pins', icon: Layers },
    { id: 'callout', label: 'Text', tip: 'Text on the map and captions (callouts)', icon: Type },
    { id: 'titles', label: 'Titles', tip: 'Title and end cards, logo, brand kit, transitions', icon: Clapperboard },
    { id: 'music', label: 'Music', tip: 'Background music', icon: Music },
    { id: 'theme', label: 'Theme', tip: 'Map colours and layers', icon: Palette },
];

type StudioToolbarProps = {
    activeTool: StudioToolId;
    onSelect: (tool: StudioToolId) => void;
};

export default function StudioToolbar({ activeTool, onSelect }: StudioToolbarProps) {
    const t = useUiText();
    return (
        <nav aria-label="Story tools" className="mc-tool-rail">
            {tools.map(({ id, label, tip, icon: Icon }) => (
                <button key={id} type="button" onClick={() => onSelect(id)} title={t(tip)}
                    aria-pressed={activeTool === id} aria-controls="studio-preview-tool-panel">
                    <Icon className="size-5" aria-hidden="true" />
                    {t(label)}
                </button>
            ))}
        </nav>
    );
}
