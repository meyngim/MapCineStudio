import { Lightbulb, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { helpFor, tipsSeenKey, toolHelp } from '@/data/help';
import { useUndoToast } from '@/hooks/use-undo-toast';
import type { StudioToolId } from './StudioToolbar';

// V7: a tip the first time each tool opens (shown once, then never again in
// this browser), an undo notice after something is removed, and the Help
// dialog with a short how-to per tool.

function readSeen(): string[] {
    try {
        const value = JSON.parse(window.localStorage.getItem(tipsSeenKey) ?? '[]');
        return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    } catch {
        return [];
    }
}

export function OneTimeTip({ tool }: { tool: StudioToolId }) {
    const [seen, setSeen] = useState(readSeen);
    const tip = helpFor(tool)?.tip;
    if (!tip || seen.includes(tool)) return null;
    function dismiss() {
        const next = [...seen, tool];
        setSeen(next);
        try { window.localStorage.setItem(tipsSeenKey, JSON.stringify(next)); } catch { /* Shown again next visit. */ }
    }
    return (
        <aside className="mc-tip" aria-label="Tip" data-testid="one-time-tip">
            <Lightbulb size={15} aria-hidden="true" />
            <p>{tip}</p>
            <button type="button" onClick={dismiss}>Got it</button>
        </aside>
    );
}

export function UndoToast() {
    const { notice, undo, dismiss } = useUndoToast();
    return (
        <div className="mc-undo-toast-region" role="status" aria-live="polite">
            {notice ? (
                <div className="mc-undo-toast" data-testid="undo-toast">
                    <span>{notice}</span>
                    <button type="button" onClick={undo}>Undo</button>
                    <button type="button" className="mc-undo-toast-close" onClick={dismiss} aria-label="Dismiss"><X size={14} aria-hidden="true" /></button>
                </div>
            ) : null}
        </div>
    );
}

export function HelpDialog({ onClose, onShowTool, onShowShortcuts }: {
    onClose: () => void;
    onShowTool: (tool: StudioToolId) => void;
    onShowShortcuts: () => void;
}) {
    const close = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        const trigger = document.activeElement;
        close.current?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            if (trigger instanceof HTMLElement) trigger.focus();
        };
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-labelledby="studio-help-heading"
                className="mc-studio-dialog my-8 w-full max-w-xl rounded-2xl border border-white/10 bg-[#121c19] p-6 shadow-2xl"
                onClick={(event) => event.stopPropagation()}>
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2 id="studio-help-heading" className="font-display text-xl font-semibold text-white">Help</h2>
                        <p className="mt-1 text-sm text-white/70">How each tool works. Show me opens the tool.</p>
                    </div>
                    <button ref={close} type="button" onClick={onClose} aria-label="Close help"
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>
                <ul className="mt-5 grid gap-3">
                    {toolHelp.map(({ tool, title, how }) => (
                        <li key={tool} className="rounded-xl border border-white/10 bg-white/5 p-3">
                            <div className="flex items-start justify-between gap-3">
                                <h3 className="text-sm font-semibold text-white">{title}</h3>
                                <button type="button" onClick={() => { onShowTool(tool); onClose(); }}
                                    aria-label={`Show me: ${title}`}
                                    className="shrink-0 rounded-lg border border-white/15 px-2.5 py-1 text-xs font-semibold text-white/80 transition hover:bg-white/10">
                                    Show me
                                </button>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-white/70">{how}</p>
                        </li>
                    ))}
                    <li className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <div className="flex items-start justify-between gap-3">
                            <h3 className="text-sm font-semibold text-white">Make the video</h3>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-white/70">
                            Press Export, pick where the video is going (YouTube, TikTok, Instagram or square), make it, watch the preview, then download the MP4.
                        </p>
                    </li>
                </ul>
                <button type="button" onClick={() => { onClose(); onShowShortcuts(); }}
                    className="mt-4 text-sm font-semibold text-teal-200 underline">
                    Keyboard shortcuts
                </button>
            </div>
        </div>
    );
}
