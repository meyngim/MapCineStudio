import { useEffect, useEffectEvent } from 'react';
import { resolveShortcut, scrubTarget } from '@/data/shortcuts';

type ShortcutHandlers = {
    time: () => number;
    total: () => number;
    onTogglePlay: () => void;
    onSeek: (seconds: number) => void;
    onSplit: () => void;
    onDeleteStop: () => void;
    onShowShortcuts: () => void;
};

// Controls that already use Space, Enter, or the arrow keys themselves.
const ownsKeys = 'input, textarea, select, button, a[href], summary, [role="button"], [role="slider"], [role="separator"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="tab"], [contenteditable=""], [contenteditable="true"]';

function isMapTarget(target: EventTarget | null) {
    return target instanceof HTMLElement && !!target.closest('.maplibregl-map');
}

// Studio keyboard shortcuts. They only fire when focus is not on a control
// that handles the key itself, and never while a dialog is open.
export function useStudioShortcuts(handlers: ShortcutHandlers) {
    const handle = useEffectEvent((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.isComposing) return;
        const action = resolveShortcut(event);
        if (!action) return;
        const target = event.target;
        if (target instanceof HTMLElement && target.closest(ownsKeys)) return;
        if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return;

        // The focused map pans with the arrow keys, so leave those to it.
        const arrow = action === 'back' || action === 'forward' || action === 'backBig' || action === 'forwardBig';
        if (arrow && isMapTarget(target)) return;

        event.preventDefault();
        if (action === 'togglePlay') handlers.onTogglePlay();
        else if (action === 'split') handlers.onSplit();
        else if (action === 'deleteStop') handlers.onDeleteStop();
        else if (action === 'showShortcuts') handlers.onShowShortcuts();
        else {
            const next = scrubTarget(action, handlers.time(), handlers.total());
            if (next !== undefined) handlers.onSeek(next);
        }
    });

    useEffect(() => {
        window.addEventListener('keydown', handle);
        return () => window.removeEventListener('keydown', handle);
    }, []);
}
