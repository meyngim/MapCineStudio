import { useEffect, useEffectEvent } from 'react';
import { useStudioStore } from '@/stores/studio-store';

type HistoryOptions = { beforeApply?: () => void; afterApply?: () => void };

function isEditingText(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target.closest('textarea, [role="textbox"]')) return true;
    const input = target.closest('input');
    return Boolean(input && input.matches('input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="email"], input[type="url"], input[type="tel"], input[type="password"]'));
}

export function useStudioHistory({ beforeApply, afterApply }: HistoryOptions = {}) {
    const canUndo = useStudioStore((state) => state.canUndo);
    const canRedo = useStudioStore((state) => state.canRedo);

    function apply(kind: 'undo' | 'redo') {
        const studio = useStudioStore.getState();
        if (!(kind === 'undo' ? studio.canUndo : studio.canRedo)) return false;
        beforeApply?.();
        const applied = studio[kind]();
        if (applied) afterApply?.();
        return applied;
    }

    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (event.defaultPrevented || event.isComposing || event.altKey
            || event.ctrlKey === event.metaKey || isEditingText(event.target)
            || document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return;

        const key = event.key.toLowerCase();
        const action = key === 'z' ? (event.shiftKey ? 'redo' : 'undo')
            : event.ctrlKey && key === 'y' && !event.shiftKey ? 'redo' : undefined;
        if (action && apply(action)) event.preventDefault();
    });

    useEffect(() => {
        const endGroup = () => useStudioStore.getState().endHistoryGroup();
        window.addEventListener('keydown', handleKey);
        window.addEventListener('pointerup', endGroup);
        window.addEventListener('pointercancel', endGroup);
        window.addEventListener('focusout', endGroup);
        window.addEventListener('blur', endGroup);
        return () => {
            window.removeEventListener('keydown', handleKey);
            window.removeEventListener('pointerup', endGroup);
            window.removeEventListener('pointercancel', endGroup);
            window.removeEventListener('focusout', endGroup);
            window.removeEventListener('blur', endGroup);
        };
    }, []);

    return { canUndo, canRedo, undo: () => apply('undo'), redo: () => apply('redo') };
}
