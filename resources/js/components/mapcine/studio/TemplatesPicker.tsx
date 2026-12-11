import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutTemplate, MapPin, X } from 'lucide-react';
import { poipetTemplateId, poipetTemplatePreview, templates } from '@/data/templates';
import { templateCategories } from '@/data/template-library';
import type { TemplateCategory } from '@/data/template-library';
import { useStudioStore } from '@/stores/studio-store';
import TemplatePreview from './TemplatePreview';

// "Start from an example — pick a trip, then swap the stops and make it
// yours." Loading a template replaces the current map with a complete,
// editable project (destinations, routes, keyframes, highlights, callouts).
// Signed-in users keep their current project saved in their account; the
// template becomes a new project. Guests lose the map in this browser
// unless they saved it — the confirm step says so.
type TemplatesPickerProps = {
    onClose: () => void;
    showLocalDraft?: boolean;
    showPreviousDraft?: boolean;
    onTemplateLoaded?: (id: string) => void;
};

export default function TemplatesPicker({ onClose, onTemplateLoaded, showLocalDraft, showPreviousDraft }: TemplatesPickerProps) {
    const hasDraft = useStudioStore((state) => state.destinations.length > 0 || !!state.narration || state.highlights.length > 0 || state.title !== "Untitled map");
    const isSignedIn = useStudioStore((state) => state.isSignedIn);
    const loadTemplate = useStudioStore((state) => state.loadTemplate);
    const [pendingId, setPendingId] = useState<string | undefined>();
    const confirmRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (pendingId) confirmRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }, [pendingId]);
    const [category, setCategory] = useState<TemplateCategory | 'All'>('All');
    const shown = category === 'All' ? templates : templates.filter((template) => template.category === category);

    function choose(templateId: string) {
        if (hasDraft && pendingId !== templateId) {
            setPendingId(templateId);
            return;
        }
        loadTemplate(templateId);
        onTemplateLoaded?.(templateId);
        onClose();
    }

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-labelledby="studio-template-heading"
                className="mc-studio-dialog my-8 w-full max-w-3xl rounded-2xl border border-white/10 bg-[#121c19] p-6 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="studio-template-heading" className="font-display text-xl font-semibold text-white">Start from an example</h2>
                        <p className="mt-1 text-sm text-white/60">
                            Pick a template, then replace its places with your own. Titles, captions and music come with it.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
                        aria-label="Close templates"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="mc-template-tabs mt-4" role="tablist" aria-label="Template categories">
                    {(['All', ...templateCategories] as const).map((name) => (
                        <button key={name} type="button" role="tab" aria-selected={category === name} onClick={() => setCategory(name)}>
                            {name}
                            <span>{name === 'All' ? templates.length : templates.filter((template) => template.category === name).length}</span>
                        </button>
                    ))}
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2" role="tabpanel" aria-label={`${category} templates`}>
                    {shown.map((template) => template.id === poipetTemplateId ? (
                        <article key={template.id} className="rounded-xl border border-teal-300/35 bg-teal-300/5 p-4 sm:col-span-2">
                            <p className="text-xs font-medium uppercase tracking-wide text-teal-300">{template.meta}</p>
                            <h3 className="mt-2 font-display font-semibold text-white">{template.name}</h3>
                            <p className="mt-1 text-sm text-white/70">{template.description}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <a href={poipetTemplatePreview}
                                    className="rounded-lg bg-teal-300 px-3 py-2 text-sm font-semibold text-[#11221e] hover:bg-teal-200">
                                    Preview timeline
                                </a>
                                <button type="button" onClick={() => choose(template.id)}
                                    className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">
                                    Use Poipet Insider
                                </button>
                            </div>
                        </article>
                    ) : (
                        <button
                            key={template.id}
                            type="button"
                            onClick={() => choose(template.id)}
                            aria-label={`${template.name}. ${template.category}. ${template.meta}`}
                            className="mc-template-card rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-teal-400/50 hover:bg-white/10"
                        >
                            <TemplatePreview project={template.project} />
                            <div className="mt-2 flex items-center gap-2 text-teal-300">
                                <LayoutTemplate className="h-4 w-4" />
                                <span className="text-xs font-medium uppercase tracking-wide">{template.meta}</span>
                            </div>
                            <span className="mt-2 block font-display text-base font-semibold text-white">{template.name}</span>
                            <span className="mt-1 block text-sm leading-relaxed text-white/60">{template.description}</span>
                            <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-teal-300">
                                <MapPin className="h-3.5 w-3.5" /> Use template
                            </span>
                        </button>
                    ))}
                </div>

                {(showLocalDraft || showPreviousDraft) && (
                    <nav aria-label="Browser drafts" className="mt-5 flex flex-wrap gap-3 border-t border-white/10 pt-3 text-xs font-semibold">
                        {showLocalDraft && <a href="/studio?draft=local" className="text-teal-200 underline">Open browser draft</a>}
                        {showPreviousDraft && <a href="/studio?draft=previous" className="text-teal-200 underline">Open previous browser draft</a>}
                    </nav>
                )}
                {pendingId ? (
                    // Pinned to the bottom of the dialog: the card that was
                    // clicked can be far up a long gallery.
                    <div ref={confirmRef} role="alertdialog" aria-label="Replace your current map?"
                        className="mc-template-confirm sticky bottom-0 mt-5 rounded-xl border border-amber-400/40 p-4 shadow-2xl">
                        <p className="text-sm font-medium text-amber-200">Replace your current map with “{templates.find((item) => item.id === pendingId)?.name}”?</p>
                        <p className="mt-1 text-sm text-white/70">
                            {isSignedIn
                                ? 'Your current map stays saved in your account. This starts a new map from the template.'
                                : 'Your current map in this browser will be replaced.'}
                        </p>
                        <div className="mt-3 flex gap-2">
                            <button
                                type="button"
                                onClick={() => choose(pendingId)}
                                className="rounded-lg bg-teal-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-teal-400"
                            >
                                Use template
                            </button>
                            <button
                                type="button"
                                onClick={() => setPendingId(undefined)}
                                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10"
                            >
                                Keep my map
                            </button>
                        </div>
                    </div>
                ) : null}
            </div>
        </div>,
        // Rendered at the studio root so a parent's layout (the start screen
        // over the map) cannot clip it; .mc-studio keeps the theme styles.
        document.querySelector('.mc-studio') ?? document.body,
    );
}
