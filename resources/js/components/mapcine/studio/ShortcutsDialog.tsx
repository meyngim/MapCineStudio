import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { shortcutGroups } from '@/data/shortcuts';

type ShortcutsDialogProps = { onClose: () => void };

export default function ShortcutsDialog({ onClose }: ShortcutsDialogProps) {
    const close = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        close.current?.focus();
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-labelledby="studio-shortcuts-heading"
                className="mc-studio-dialog my-8 w-full max-w-lg rounded-2xl border border-white/10 bg-[#121c19] p-6 shadow-2xl"
                onClick={(event) => event.stopPropagation()}>
                <div className="flex items-start justify-between gap-4">
                    <h2 id="studio-shortcuts-heading" className="font-display text-xl font-semibold text-white">Keyboard shortcuts</h2>
                    <button ref={close} type="button" onClick={onClose} aria-label="Close shortcuts"
                        className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>
                {shortcutGroups.map(({ title, items }) => (
                    <section key={title} className="mt-5" aria-label={title}>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-300">{title}</h3>
                        <ul className="mt-2 divide-y divide-white/10">
                            {items.map(({ keys, label }) => (
                                <li key={label} className="flex items-center justify-between gap-4 py-2 text-sm text-white/80">
                                    <span>{label}</span>
                                    <span className="flex shrink-0 items-center gap-1">
                                        {keys.map((key) => (
                                            <kbd key={key} className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-xs font-semibold text-white">{key}</kbd>
                                        ))}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </div>
    );
}
