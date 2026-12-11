import { useEffect, useRef, useState } from 'react';
import { removalNotice } from '@/data/undo-notice';
import { useStudioStore } from '@/stores/studio-store';

// Shows "Removed … · Undo" for a few seconds after an edit removes something
// (V7). An edit (or a redo that removes something again) leaves nothing to
// redo; an undo or loading a project does, or clears undo, and hides any
// notice, so it never says "removed" about something that is back.
export function useUndoToast(durationMs = 7000) {
    const [notice, setNotice] = useState<string | undefined>();
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => useStudioStore.subscribe((next, previous) => {
        const newEdit = next.canUndo && !next.canRedo;
        if (!newEdit) {
            if (next.canRedo !== previous.canRedo || next.canUndo !== previous.canUndo) {
                clearTimeout(timer.current);
                setNotice(undefined);
            }
            return;
        }
        if (next.destinations === previous.destinations && next.highlights === previous.highlights
            && next.callouts === previous.callouts && next.customPins === previous.customPins && next.flowArrows === previous.flowArrows) return;
        const message = removalNotice(previous, next);
        if (!message) return;
        clearTimeout(timer.current);
        setNotice(message);
        timer.current = setTimeout(() => setNotice(undefined), durationMs);
    }), [durationMs]);

    useEffect(() => () => clearTimeout(timer.current), []);

    return {
        notice,
        dismiss() {
            clearTimeout(timer.current);
            setNotice(undefined);
        },
        undo() {
            clearTimeout(timer.current);
            setNotice(undefined);
            useStudioStore.getState().undo();
        },
    };
}
