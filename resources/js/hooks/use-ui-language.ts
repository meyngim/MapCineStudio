import { useEffect } from 'react';
import { ensureStoryFonts } from '@/lib/story-assets';
import { useEditorPreferences } from '@/stores/editor-preferences';

// The studio chrome's language (V7). Khmer loads Kantumruy Pro (OFL, already
// part of the story fonts) so the menus are not drawn with a system fallback.
export function useUiLanguage() {
    const language = useEditorPreferences((state) => state.uiLanguage);
    useEffect(() => {
        if (language === 'km') ensureStoryFonts();
    }, [language]);
    return language;
}
