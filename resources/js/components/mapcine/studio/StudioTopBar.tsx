import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleAlert, CircleHelp, Download, Eye, Keyboard, LayoutTemplate, LoaderCircle, Pause, Redo2, Undo2 } from 'lucide-react';
import type { LabelLanguage } from '@/data/themes';
import { useUiText } from '@/stores/editor-preferences';
import { useStudioStore } from '@/stores/studio-store';
import { HelpDialog } from './StudioHelp';
import StudioSettings from './StudioSettings';
import type { StudioToolId } from './StudioToolbar';
import TemplatesPicker from './TemplatesPicker';
import './studio-top-bar.css';

// The studio top bar: project title, templates entry point, and the save
// indicator (guest: browser autosave; signed-in: cloud save). Preview
// toggles the same playback as the timeline; Export opens the export dialog.
export type EditorAppearance = 'light' | 'dark';

type StudioTopBarProps = {
    alternateDraft?: 'local' | 'previous';
    showLocalDraft?: boolean;
    showPreviousDraft?: boolean;
    templatePreview?: boolean;
    appearance?: EditorAppearance;
    onToggleAppearance?: () => void;
    language: LabelLanguage;
    onLanguageChange: (language: LabelLanguage) => void;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    onTemplateLoaded?: (id: string) => void;
    onExport: () => void;
    canExport: boolean;
    playing: boolean;
    canPreview: boolean;
    onPreview: () => void;
    onShowShortcuts: () => void;
    onShowTool: (tool: StudioToolId) => void;
};

export default function StudioTopBar({
    alternateDraft, showLocalDraft, showPreviousDraft, templatePreview = false, appearance = 'light',
    onToggleAppearance, language, onLanguageChange, canUndo, canRedo, onUndo, onRedo,
    onTemplateLoaded, onExport, canExport, playing, canPreview, onPreview, onShowShortcuts, onShowTool,
}: StudioTopBarProps) {
    const title = useStudioStore((state) => state.title);
    const setTitle = useStudioStore((state) => state.setTitle);
    const isSignedIn = useStudioStore((state) => state.isSignedIn);
    const saveStatus = useStudioStore((state) => state.saveStatus);
    const saveProject = useStudioStore((state) => state.saveProject);
    const [templatesOpen, setTemplatesOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const header = useRef<HTMLElement>(null);
    const t = useUiText();

    useLayoutEffect(() => {
        const element = header.current;
        const shell = element?.parentElement;
        if (!element || !shell) return;
        // Keep the fitted map and timeline inside the viewport when the title wraps.
        const measure = () => shell.style.setProperty('--mc-header-height', element.offsetHeight + 'px');
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        measure();
        return () => {
            observer.disconnect();
            shell.style.removeProperty('--mc-header-height');
        };
    }, []);

    const statusText = t(
        templatePreview ? 'Template preview · changes are not saved' :
        saveStatus === 'saving' ? 'Saving…' :
        saveStatus === 'error' ? 'Couldn’t save' :
        saveStatus === 'saved' ? (isSignedIn ? 'Saved to your account' : 'Saved in this browser') :
        'Not saved yet');

    return (
        <header ref={header} className="mc-studio-header shrink-0 border-b px-3 sm:px-4">
            <div className="mc-header-identity">
                <a href="/" className="flex shrink-0 items-center gap-2">
                    <span className="font-display text-lg font-bold tracking-tight text-white">
                        Map<span className="text-teal-400">Cine</span>
                    </span>
                </a>
                <textarea
                    value={title}
                    onChange={(event) => setTitle(event.target.value.replace(/[\r\n]+/g, ' '))}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        event.currentTarget.blur();
                    }}
                    className="mc-project-title"
                    rows={2}
                    placeholder="Untitled map"
                    title={title || 'Untitled map'}
                    aria-label="Project title"
                />
            </div>

            <div className="mc-header-actions flex shrink-0 items-center gap-1 sm:gap-2">
                {(templatePreview || alternateDraft) && <a href="/studio"
                    aria-label={templatePreview ? 'Back to Studio' : 'Main Studio'}
                    title={templatePreview ? 'Back to Studio' : 'Main Studio'}
                    className="mc-header-back rounded-lg px-2 py-2 text-xs font-semibold">
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>{templatePreview ? 'Back to Studio' : 'Main Studio'}</span>
                </a>}
                {saveStatus === 'error' ? (
                    <button
                        type="button"
                        onClick={() => void saveProject()}
                        className="hidden items-center gap-1.5 rounded-full border border-red-400/40 bg-red-400/10 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:bg-red-400/20 sm:inline-flex"
                        title="Retry saving"
                    >
                        <CircleAlert className="h-3.5 w-3.5" /> {statusText}
                    </button>
                ) : (
                    <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/60 sm:inline-flex">
                        {saveStatus === 'saving' ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null}
                        {statusText}
                    </span>
                )}
                {!templatePreview && <button
                    type="button"
                    onClick={() => setTemplatesOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 transition hover:bg-white/10"
                >
                    <LayoutTemplate className="h-4 w-4" />
                    <span className="sr-only sm:not-sr-only">{t('Templates')}</span>
                </button>}
                <button
                    type="button"
                    onClick={onPreview}
                    aria-pressed={playing}
                    title={playing ? 'Pause the preview' : canPreview ? 'Play the map animation' : 'Add a destination to preview — opens the place search'}
                    className={`hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition md:inline-flex ${playing
                        ? 'border-teal-400 bg-teal-500 text-white hover:bg-teal-400'
                        : 'border-white/15 text-white/80 hover:bg-white/10'}`}
                >
                    {playing ? <Pause className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    {t(playing ? 'Pause' : 'Preview')}
                </button>
                <div role="group" aria-label="Edit history" className="mc-history-actions">
                    <button type="button" aria-label="Undo" aria-keyshortcuts="Meta+Z Control+Z"
                        title="Undo (Mac: ⌘Z · Windows: Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
                        <Undo2 className="size-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Redo" aria-keyshortcuts="Meta+Shift+Z Control+Y Control+Shift+Z"
                        title="Redo (Mac: ⇧⌘Z · Windows: Ctrl+Y or Ctrl+Shift+Z)" disabled={!canRedo} onClick={onRedo}>
                        <Redo2 className="size-4" aria-hidden="true" />
                    </button>
                </div>
                <button type="button" aria-label={t('Help')} title={t('Help')} onClick={() => setHelpOpen(true)} className="mc-settings-trigger">
                    <CircleHelp className="size-4" aria-hidden="true" />
                </button>
                {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} onShowTool={onShowTool} onShowShortcuts={onShowShortcuts} />}
                <button type="button" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={onShowShortcuts}
                    aria-keyshortcuts="?" className="mc-settings-trigger mc-shortcuts-trigger">
                    <Keyboard className="size-4" aria-hidden="true" />
                </button>
                <StudioSettings appearance={appearance} onToggleAppearance={onToggleAppearance}
                    language={language} onLanguageChange={onLanguageChange} />
                <button
                    type="button"
                    onClick={onExport}
                    aria-label={t('Export')}
                    disabled={!canExport}
                    title={canExport ? 'Export as an MP4 video' : 'Add a destination to export'}
                    className="mc-export-trigger inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-teal-500"
                >
                    <Download className="h-4 w-4" aria-hidden="true" /> <span>{t('Export')}</span>
                </button>
            </div>

            {templatesOpen ? <TemplatesPicker onClose={() => setTemplatesOpen(false)} onTemplateLoaded={onTemplateLoaded}
                showLocalDraft={showLocalDraft} showPreviousDraft={showPreviousDraft} /> : null}
        </header>
    );
}
