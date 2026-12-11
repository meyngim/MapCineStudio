import { create } from 'zustand';
import { translate } from '@/data/ui-strings';
import type { UiLanguage } from '@/data/ui-strings';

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

const uiLanguageKey = 'mapcine.studio.ui-language';

function readUiLanguage(): UiLanguage {
    try {
        return window.localStorage.getItem(uiLanguageKey) === 'km' ? 'km' : 'en';
    } catch {
        return 'en';
    }
}

type EditorPreferences = {
    // Power features (numeric camera fields, the track timeline) start
    // closed. Turning this on opens them everywhere by default.
    advanced: boolean;
    setAdvanced: (advanced: boolean) => void;
    // The language of the studio chrome (V7). Not the map's label language,
    // which belongs to the project.
    uiLanguage: UiLanguage;
    setUiLanguage: (language: UiLanguage) => void;
};

export const useEditorPreferences = create<EditorPreferences>()((set) => ({
    advanced: typeof window === 'undefined' ? false : readFlag(advancedKey),
    setAdvanced(advanced) {
        writeFlag(advancedKey, advanced);
        set({ advanced });
    },
    uiLanguage: typeof window === 'undefined' ? 'en' : readUiLanguage(),
    setUiLanguage(uiLanguage) {
        try {
            window.localStorage.setItem(uiLanguageKey, uiLanguage);
        } catch {
            // The choice still applies for this session.
        }
        set({ uiLanguage });
    },
}));

// The chrome's words in the chosen language; English when not translated.
export function useUiText() {
    const language = useEditorPreferences((state) => state.uiLanguage);
    return (text: string) => translate(language, text);
}
