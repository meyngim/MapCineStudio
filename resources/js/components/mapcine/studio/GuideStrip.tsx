import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useUiText } from '@/stores/editor-preferences';

// A three-step path for first-time users: add places, pick a look, preview
// and download. Each step is a button that does the next action, and the
// strip can be dismissed for good.
export type GuideStepId = 'places' | 'style' | 'finish';

type GuideStripProps = {
    placesDone: boolean;
    styleDone: boolean;
    finishDone: boolean;
    onPlaces: () => void;
    onStyle: () => void;
    onFinish: () => void;
};

const dismissedKey = 'mapcine.studio.guide-dismissed.v1';

function readDismissed() {
    try { return window.localStorage.getItem(dismissedKey) === '1'; } catch { return false; }
}

export default function GuideStrip({ placesDone, styleDone, finishDone, onPlaces, onStyle, onFinish }: GuideStripProps) {
    const [dismissed, setDismissed] = useState(readDismissed);
    const t = useUiText();
    if (dismissed) return null;

    const steps: { id: GuideStepId; label: string; done: boolean; run: () => void }[] = [
        { id: 'places', label: 'Add places', done: placesDone, run: onPlaces },
        { id: 'style', label: 'Pick a look', done: styleDone, run: onStyle },
        { id: 'finish', label: 'Preview and download', done: finishDone, run: onFinish },
    ];
    // The first unfinished step is highlighted as "what to do next".
    const next = steps.find(({ done }) => !done)?.id;

    function dismiss() {
        setDismissed(true);
        try { window.localStorage.setItem(dismissedKey, '1'); } catch { /* Hidden for this session only. */ }
    }

    return (
        <nav className="mc-guide mc-studio-dialog" aria-label="Getting started" data-testid="guide-strip">
            <ol>
                {steps.map(({ id, label, done, run }, index) => (
                    <li key={id}>
                        <button type="button" onClick={run} data-done={done} data-next={id === next}
                            aria-label={`${t('Step')} ${index + 1}: ${t(label)}${done ? t(', done') : ''}`}>
                            <span className="mc-guide-mark" aria-hidden="true">{done ? <Check size={12} /> : index + 1}</span>
                            {t(label)}
                        </button>
                    </li>
                ))}
            </ol>
            <button type="button" className="mc-guide-close" onClick={dismiss} aria-label="Hide getting started steps" title="Hide these steps">
                <X size={14} aria-hidden="true" />
            </button>
        </nav>
    );
}
