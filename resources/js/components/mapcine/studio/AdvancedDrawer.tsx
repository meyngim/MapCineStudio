import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useEditorPreferences } from '@/stores/editor-preferences';

// Power settings live behind this drawer. It starts closed for beginners and
// open when the Advanced switch (Settings menu) is on. The content is only
// rendered while open, so closed drawers add no extra controls to the page.
export default function AdvancedDrawer({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
    const advanced = useEditorPreferences((state) => state.advanced);
    const [open, setOpen] = useState(advanced);
    useEffect(() => setOpen(advanced), [advanced]);

    return (
        <details className="mc-advanced" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
            <summary>
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{label}</span>
                {hint ? <small>{hint}</small> : null}
            </summary>
            {open ? <div className="mc-advanced-body">{children}</div> : null}
        </details>
    );
}
