import { useEffect, useMemo, useState } from 'react';
import { builtInThemes, persistThemeSettings } from '@/data/themes';
import type { CustomThemeDraft, ThemeLayers } from '@/data/themes';
import { useStudioStore } from '@/stores/studio-store';

// Map theme selection, the unsaved theme preview, layer toggles, and the
// warnings that go with them. Behaviour moved unchanged from pages/studio.tsx.
export function useThemeControls(templatePreview: boolean) {
    const themeSettings = useStudioStore((state) => state.themeSettings);
    const storeSelectMapTheme = useStudioStore((state) => state.selectMapTheme);
    const storeSaveMapTheme = useStudioStore((state) => state.saveMapTheme);
    const storeDeleteMapTheme = useStudioStore((state) => state.deleteMapTheme);
    const storeChangeThemeLayer = useStudioStore((state) => state.changeThemeLayer);
    const [themePreview, setThemePreview] = useState<CustomThemeDraft>();
    const [storageUnavailable, setStorageUnavailable] = useState(false);
    const [terrainError, setTerrainError] = useState(false);

    const themeOptions = useMemo(() => [...builtInThemes, ...themeSettings.customThemes], [themeSettings.customThemes]);
    const selectedTheme = themeOptions.find(({ id }) => id === themeSettings.selectedId) ?? builtInThemes[1];
    const mapTheme = useMemo(
        () => themePreview ? { ...themePreview, id: selectedTheme.id, name: selectedTheme.name } : selectedTheme,
        [themePreview, selectedTheme],
    );

    useEffect(() => {
        if (!templatePreview) setStorageUnavailable(!persistThemeSettings(themeSettings));
    }, [templatePreview, themeSettings]);

    function selectMapTheme(id: string) {
        if (id === selectedTheme.id) return;
        setThemePreview(undefined);
        storeSelectMapTheme(id);
    }

    function saveMapTheme(draft: CustomThemeDraft, id?: string) {
        setThemePreview(undefined);
        storeSaveMapTheme(draft, id);
    }

    function deleteMapTheme(id: string) {
        if (selectedTheme.id === id) setThemePreview(undefined);
        storeDeleteMapTheme(id);
    }

    function changeThemeLayer(key: keyof ThemeLayers, checked: boolean) {
        if (key === 'terrain') setTerrainError(false);
        storeChangeThemeLayer(key, checked);
    }

    function failTerrain() {
        changeThemeLayer('terrain', false);
        setTerrainError(true);
    }

    return {
        themeSettings, themeOptions, selectedTheme, mapTheme, storageUnavailable, terrainError,
        setThemePreview, clearThemePreview: () => setThemePreview(undefined),
        selectMapTheme, saveMapTheme, deleteMapTheme, changeThemeLayer, failTerrain,
    };
}
