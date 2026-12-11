import { create } from 'zustand';
import { defaultCard } from '@/data/story-styles';
import type { FontId, LogoOverlay, StorySettings } from '@/types/project';

// A brand kit is saved once in this browser and applied to any project:
// a main colour (captions, plates, transitions), a text colour for cards,
// a font, and an optional logo.
export type BrandKit = { accent: string; text: string; background: string; font: FontId; logo?: Pick<LogoOverlay, 'src' | 'x' | 'y' | 'width'> };

const storageKey = 'mapcine.brandkit.v1';

function read(): BrandKit | undefined {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const value = JSON.parse(raw) as Partial<BrandKit>;
        if (typeof value.accent !== 'string' || typeof value.text !== 'string' || typeof value.font !== 'string') return;
        return {
            accent: value.accent, text: value.text, background: typeof value.background === 'string' ? value.background : '#0d1512',
            font: value.font, ...(value.logo?.src ? { logo: value.logo } : {}),
        };
    } catch {
        return;
    }
}

type BrandKitStore = { kit?: BrandKit; error?: string; save: (kit: BrandKit) => void; clear: () => void };

export const useBrandKit = create<BrandKitStore>()((set) => ({
    kit: read(),
    save(kit) {
        try {
            localStorage.setItem(storageKey, JSON.stringify(kit));
            set({ kit, error: undefined });
        } catch {
            set({ kit, error: 'The brand kit is used now but could not be saved in this browser (storage is full or blocked).' });
        }
    },
    clear() {
        try { localStorage.removeItem(storageKey); } catch { /* nothing saved */ }
        set({ kit: undefined, error: undefined });
    },
}));

// The brand kit taken from a project's current look.
export function brandKitFrom(story: StorySettings): BrandKit {
    const card = story.titleCard ?? story.endCard;
    return {
        accent: story.accent,
        text: card?.color ?? '#ffffff',
        background: card?.backgroundColor ?? story.transitionColor,
        font: card?.font ?? story.font,
        ...(story.logo ? { logo: { src: story.logo.src, x: story.logo.x, y: story.logo.y, width: story.logo.width } } : {}),
    };
}

// Applies a brand kit: colours and font on captions, cards and transitions,
// and the logo. Card text and timing, and the logo opacity, are kept.
export function applyBrandKit(story: StorySettings, kit: BrandKit, projectTitle: string): StorySettings {
    const brand = (card: StorySettings['titleCard'], kind: 'title' | 'end') => {
        const base = card ?? defaultCard(kind, projectTitle);
        return { ...base, font: kit.font, color: kit.text, backgroundColor: kit.background };
    };
    return {
        ...story,
        accent: kit.accent,
        font: kit.font,
        transitionColor: kit.background,
        titleCard: brand(story.titleCard, 'title'),
        endCard: brand(story.endCard, 'end'),
        ...(kit.logo ? { logo: { ...kit.logo, opacity: story.logo?.opacity ?? 1 } } : {}),
    };
}
