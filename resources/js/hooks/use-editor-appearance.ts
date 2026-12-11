import { useEffect, useState } from 'react';
import type { EditorAppearance } from '@/components/mapcine/studio/StudioTopBar';

const editorAppearanceKey = 'mapcine.studio.appearance.v1';

// Light or dark editor chrome, remembered in localStorage and kept in sync
// across browser tabs. Falls back to a session-only choice when storage is blocked.
export function useEditorAppearance() {
    const [appearance, setAppearance] = useState<EditorAppearance>('light');

    useEffect(() => {
        try {
            setAppearance(window.localStorage.getItem(editorAppearanceKey) === 'dark' ? 'dark' : 'light');
        } catch { /* The editor still supports a session-only choice. */ }
        const onStorage = (event: StorageEvent) => {
            if (event.key === editorAppearanceKey || event.key === null) setAppearance(event.newValue === 'dark' ? 'dark' : 'light');
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    function toggleAppearance() {
        const next = appearance === 'light' ? 'dark' : 'light';
        setAppearance(next);
        try { window.localStorage.setItem(editorAppearanceKey, next); }
        catch { /* Keep the preference for this session when storage is unavailable. */ }
    }

    return { appearance, toggleAppearance };
}
