import { ArrowLeft, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useUiText } from '@/stores/editor-preferences';
import { OneTimeTip, UndoToast } from './StudioHelp';
import StudioToolbar from './StudioToolbar';
import type { StudioToolId } from './StudioToolbar';
import './studio.css';
import './studio-sidebar.css';
import './studio-start.css';
import './studio-scenes.css';
import './studio-storyboard.css';
import './studio-story.css';
import './studio-templates.css';

const panelTitles: Record<StudioToolId, string> = {
    place: 'Places', camera: 'Scenes', route: 'Travel between places',
    highlight: 'Highlight areas', callout: 'Text on the map', titles: 'Titles and branding', music: 'Music', theme: 'Map appearance',
};

type Props = {
    tool: StudioToolId;
    stopCount: number;
    collapsed: boolean;
    tracksExpanded: boolean;
    onCollapse: () => void;
    onTool: (tool: StudioToolId) => void;
    onSearch: () => void;
    onBack: () => void;
    inspector: ReactNode;
    canvas: ReactNode;
    // Drawn over the map, for example the start screen of an empty project.
    overlay?: ReactNode;
    timeline: ReactNode;
};

const minPreview = 38;
const maxPreview = 77;
const balancedPreview = 57;
const clampSplit = (value: number) => Math.round(Math.max(minPreview, Math.min(maxPreview, value)));

export default function StudioShell({ tool, stopCount, collapsed, tracksExpanded, onCollapse, onTool, onSearch, onBack, inspector, canvas, overlay, timeline }: Props) {
    const t = useUiText();
    const [split, setSplit] = useState(balancedPreview);
    const workspace = useRef<HTMLDivElement>(null);
    const drag = useRef<{ id: number; startY: number; split: number; height: number } | null>(null);
    const places = tool === 'place';
    const collapseButton = useRef<HTMLButtonElement>(null);
    const expandButton = useRef<HTMLButtonElement>(null);
    const panelScroll = useRef<HTMLDivElement>(null);
    const restoreToggleFocus = useRef(false);
    const heading = useRef<HTMLHeadingElement>(null);
    const restoreBackFocus = useRef(false);

    useLayoutEffect(() => {
        if (!restoreToggleFocus.current) return;
        restoreToggleFocus.current = false;
        (collapsed ? expandButton : collapseButton).current?.focus({ preventScroll: !collapsed });
    }, [collapsed]);

    useLayoutEffect(() => {
        if (panelScroll.current) panelScroll.current.scrollTop = 0;
        if (restoreBackFocus.current) {
            heading.current?.focus({ preventScroll: true });
            restoreBackFocus.current = false;
        }
    }, [tool]);

    function toggleTools() {
        restoreToggleFocus.current = true;
        onCollapse();
    }

    return (
        <main aria-label="Studio workspace" className="mc-editor" data-inspector={collapsed ? 'closed' : 'open'}>
            <div ref={workspace} className="mc-stage-side" data-editing={tracksExpanded}
                style={{ '--mc-split': `${split}%` } as CSSProperties}>
                <div id="studio-preview-stage" className="mc-stage">
                    {collapsed && <button ref={expandButton} type="button" onClick={toggleTools} aria-expanded={false}
                        aria-controls="studio-preview-inspector" className="mc-toggle-tools" aria-label="Show tools" title="Show tools">
                        <PanelLeftOpen size={17} aria-hidden="true" />
                    </button>}
                    {canvas}
                    {overlay}
                </div>
                {tracksExpanded && (
                    <div className="mc-stage-splitter" role="separator" tabIndex={0}
                        aria-label="Resize map and timeline" aria-controls="studio-preview-stage studio-preview-tracks"
                        aria-orientation="horizontal" aria-valuemin={minPreview} aria-valuemax={maxPreview}
                        aria-valuenow={split} aria-valuetext={`Map preview: ${split}%`}
                        title="Drag up for more timeline, or down for more map · Arrow keys work too · Double-click to reset"
                        onPointerDown={(event) => {
                            const height = workspace.current?.clientHeight;
                            if (!height || !event.isPrimary || event.button !== 0) return;
                            drag.current = { id: event.pointerId, startY: event.clientY, split, height };
                            event.currentTarget.setPointerCapture(event.pointerId);
                            event.currentTarget.focus({ preventScroll: true });
                        }}
                        onPointerMove={(event) => {
                            const current = drag.current;
                            if (current?.id === event.pointerId) setSplit(clampSplit(current.split + 100 * (event.clientY - current.startY) / current.height));
                        }}
                        onLostPointerCapture={() => { drag.current = null; }}
                        onPointerUp={() => { drag.current = null; }}
                        onPointerCancel={() => { drag.current = null; }}
                        onDoubleClick={() => setSplit(balancedPreview)}
                        onKeyDown={(event) => {
                            const next = { ArrowUp: split - 3, ArrowDown: split + 3,
                                Home: minPreview, End: maxPreview, Enter: balancedPreview }[event.key];
                            if (next === undefined) return;
                            event.preventDefault();
                            setSplit(clampSplit(next));
                        }}>
                        <span aria-hidden="true" /><small aria-hidden="true">Resize timeline tracks</small><span aria-hidden="true" />
                    </div>
                )}
                <div className="mc-transport">{timeline}</div>
            </div>

            <aside id="studio-preview-inspector" className="mc-inspector" aria-label="Editing sidebar" hidden={collapsed}>
                <StudioToolbar activeTool={tool} onSelect={onTool} />
                <section id="studio-preview-tool-panel" className="mc-inspector-body" aria-labelledby="studio-preview-tool-title">
                    <div className="mc-inspector-heading">
                        {!places && <button type="button" className="mc-sidebar-back" aria-label="Back to places" title="Back to places"
                            onClick={() => { restoreBackFocus.current = true; onBack(); }}>
                            <ArrowLeft size={16} aria-hidden="true" />
                        </button>}
                        <h1 ref={heading} tabIndex={-1} id="studio-preview-tool-title">{t(panelTitles[tool])}</h1>
                        {!places && <button type="button" onClick={onSearch} className="mc-inspector-search">
                            <Search size={14} aria-hidden="true" /> Add place
                        </button>}
                        <button ref={collapseButton} type="button" onClick={toggleTools} aria-expanded={true}
                            aria-controls="studio-preview-inspector" className="mc-collapse-tools" aria-label="Hide tools" title="Hide tools">
                            <PanelLeftClose size={17} aria-hidden="true" />
                        </button>
                    </div>
                    <div ref={panelScroll} className="mc-inspector-content">
                        {places && !stopCount && <p className="mc-inspector-hint">Add a place, then add a second one and MapCine animates the trip between them.</p>}
                        {stopCount > 0 && <OneTimeTip tool={tool} />}
                        {inspector}
                    </div>
                </section>
            </aside>
            <UndoToast />
        </main>
    );
}
