import { create } from 'zustand';

// Editor preferences belong to this browser, not to a project, so they never
// go into the saved project JSON. Storage can be blocked (private windows),
// so every read and write is guarded and the defaults always work.
const advancedKey = 'mapcine.studio.advanced';

function readFlag(key: string) {
    try {
        return window.localStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function writeFlag(key: string, value: boolean) {
    try {
        window.localStorage.setItem(key, value ? '1' : '0');
    } catch {
        // The choice still applies for this session.
    }
}

type EditorPreferences = {
    // Power features (numeric camera fields, the track timeline) start
    // closed. Turning this on opens them everywhere by default.
    advanced: boolean;
    setAdvanced: (advanced: boolean) => void;
};

export const useEditorPreferences = create<EditorPreferences>()((set) => ({
    advanced: typeof window === 'undefined' ? false : readFlag(advancedKey),
    setAdvanced(advanced) {
        writeFlag(advancedKey, advanced);
        set({ advanced });
    },
}));
