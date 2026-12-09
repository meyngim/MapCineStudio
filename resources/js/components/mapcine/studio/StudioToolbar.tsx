import { Layers, MapPin, Palette, Route as RouteIcon, Type, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type StudioToolId = 'place' | 'camera' | 'route' | 'highlight' | 'callout' | 'theme';

type StudioTool = {
    id: StudioToolId;
    label: string;
    icon: LucideIcon;
};

const tools: StudioTool[] = [
    { id: 'place', label: 'Add place', icon: MapPin },
    { id: 'camera', label: 'Camera', icon: Video },
    { id: 'route', label: 'Route', icon: RouteIcon },
    { id: 'highlight', label: 'Highlight', icon: Layers },
    { id: 'callout', label: 'Callout', icon: Type },
    { id: 'theme', label: 'Theme', icon: Palette },
];

type StudioToolbarProps = {
    activeTool: StudioToolId;
    onSelect: (tool: StudioToolId) => void;
};

export default function StudioToolbar({ activeTool, onSelect }: StudioToolbarProps) {
    return (
        <nav aria-label="Story tools" className="mc-tool-rail">
            {tools.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => onSelect(id)}
                    aria-pressed={activeTool === id} aria-controls="studio-preview-tool-panel">
                    <Icon className="size-5" aria-hidden="true" />
                    {label}
                </button>
            ))}
        </nav>
    );
}
