export type MapThemeColors = {
    land: string;
    water: string;
    roads: string;
    borders: string;
    labels: string;
};

export type VectorThemeBase = 'light' | 'dark';

export type BuiltInTheme = {
    id: string;
    name: string;
    colors: MapThemeColors;
    base: VectorThemeBase | 'satellite';
};

export type CustomTheme = {
    id: string;
    name: string;
    colors: MapThemeColors;
    base: VectorThemeBase;
};

export type CustomThemeDraft = Omit<CustomTheme, 'id'>;
export type LabelLanguage = 'en' | 'km' | 'both';
export type ThemeLayers = { roads: boolean; labels: boolean; borders: boolean; buildings: boolean; terrain: boolean };

export type ThemeSettings = {
    selectedId: string;
    customThemes: CustomTheme[];
    layers: ThemeLayers;
    language: LabelLanguage;
};

export const builtInThemes = [
    {
        id: 'poipet-insider', name: 'Poipet Insider', base: 'dark',
        colors: { land: '#142B49', water: '#0B172C', roads: '#EF924D', borders: '#BA653D', labels: '#F6E3CB' },
    },
    {
        id: 'dark', name: 'Dark', base: 'dark',
        colors: { land: '#0E0E0E', water: '#2C353C', roads: '#414758', borders: '#606060', labels: '#AEBFCF' },
    },
    {
        id: 'light', name: 'Light', base: 'light',
        colors: { land: '#FAFAF8', water: '#D4DADC', roads: '#FDFDFD', borders: '#EBD6D8', labels: '#697B89' },
    },
    {
        id: 'minimal', name: 'Minimal', base: 'light',
        colors: { land: '#F5F6F3', water: '#E1E9EB', roads: '#CFD6D3', borders: '#B5BDBA', labels: '#596667' },
    },
    {
        id: 'vintage', name: 'Vintage', base: 'light',
        colors: { land: '#E7D3AE', water: '#ACB8A3', roads: '#916748', borders: '#A68460', labels: '#FFF0CD' },
    },
    {
        id: 'satellite', name: 'Satellite', base: 'satellite',
        colors: { land: '#627352', water: '#203D65', roads: '#A48D71', borders: '#7C806E', labels: '#DFE4D5' },
    },
] satisfies BuiltInTheme[];

export const colorFields = { land: 'Land', water: 'Water', roads: 'Roads', borders: 'Borders', labels: 'Labels' } satisfies Record<keyof MapThemeColors, string>;
export const layerFields = { roads: 'Roads', labels: 'Labels', borders: 'Borders', buildings: '3D buildings', terrain: 'Terrain' } satisfies Record<keyof ThemeLayers, string>;

export const themeStorageKey = 'mapcine.theme-settings.v1';

export const defaultThemeSettings: ThemeSettings = {
    selectedId: 'dark',
    customThemes: [],
    layers: { roads: true, labels: true, borders: true, buildings: false, terrain: false },
    language: 'en',
};

function isCustomTheme(value: unknown): value is CustomTheme {
    if (!value || typeof value !== 'object') return false;
    const theme = value as Partial<CustomTheme>;
    return typeof theme.id === 'string' && theme.id.startsWith('custom-')
        && typeof theme.name === 'string' && !!theme.name.trim()
        && (theme.base === 'light' || theme.base === 'dark')
        && !!theme.colors && (Object.keys(colorFields) as (keyof MapThemeColors)[])
            .every((key) => typeof theme.colors?.[key] === 'string' && /^#[\da-f]{6}$/i.test(theme.colors[key]));
}

export function readThemeSettings(): ThemeSettings {
    try {
        const saved = JSON.parse(localStorage.getItem(themeStorageKey) ?? 'null') as Partial<ThemeSettings> | null;
        if (!saved) return defaultThemeSettings;

        const customThemes = Array.isArray(saved.customThemes) ? saved.customThemes.filter(isCustomTheme) : [];
        const selectedId = [...builtInThemes, ...customThemes].some(({ id }) => id === saved.selectedId)
            ? saved.selectedId! : defaultThemeSettings.selectedId;
        const layers = { ...defaultThemeSettings.layers };
        for (const key of Object.keys(layers) as (keyof ThemeLayers)[]) {
            if (typeof saved.layers?.[key] === 'boolean') layers[key] = saved.layers[key];
        }
        const language = saved.language === 'km' || saved.language === 'both' ? saved.language : 'en';
        return { selectedId, customThemes, layers, language };
    } catch {
        return defaultThemeSettings;
    }
}

export function persistThemeSettings(settings: ThemeSettings) {
    try {
        localStorage.setItem(themeStorageKey, JSON.stringify(settings));
        return true;
    } catch {
        return false;
    }
}
