import type { CaptionPreset, CustomPin, Entrance, FontId, MusicSettings, StoryCard, StorySettings, TextStyleId } from '@/types/project';

// Fonts for titles and captions. All are SIL Open Font License, served by
// Google Fonts (see docs/ASSETS.md). `family` is the CSS family name.
export type StoryFont = { id: FontId; label: string; family: string; khmer: boolean; weights: number[] };

export const storyFonts: StoryFont[] = [
    { id: 'inter', label: 'Inter', family: 'Inter', khmer: false, weights: [500, 700] },
    { id: 'sora', label: 'Sora', family: 'Sora', khmer: false, weights: [600, 800] },
    { id: 'montserrat', label: 'Montserrat', family: 'Montserrat', khmer: false, weights: [500, 800] },
    { id: 'fraunces', label: 'Fraunces', family: 'Fraunces', khmer: false, weights: [600, 700] },
    { id: 'playfair', label: 'Playfair Display', family: 'Playfair Display', khmer: false, weights: [600, 800] },
    { id: 'bebas', label: 'Bebas Neue', family: 'Bebas Neue', khmer: false, weights: [400] },
    { id: 'caveat', label: 'Caveat (handwriting)', family: 'Caveat', khmer: false, weights: [600, 700] },
    { id: 'kantumruy', label: 'Kantumruy Pro (Khmer)', family: 'Kantumruy Pro', khmer: true, weights: [500, 700] },
    { id: 'battambang', label: 'Battambang (Khmer)', family: 'Battambang', khmer: true, weights: [400, 700] },
    { id: 'moul', label: 'Moul (Khmer titles)', family: 'Moul', khmer: true, weights: [400] },
];

export function storyFont(id: FontId | undefined) {
    return storyFonts.find((font) => font.id === id) ?? storyFonts[0];
}

// Khmer text falls back to a Khmer font even when a Latin font is chosen.
export function fontStack(id: FontId | undefined) {
    return `"${storyFont(id).family}", "Kantumruy Pro", Inter, sans-serif`;
}

export function storyFontsUrl() {
    const families = storyFonts.map(({ family, weights }) => `family=${family.replace(/ /g, '+')}:wght@${weights.join(';')}`);
    return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

// Ten looks for title and end cards. Sizes are in pixels at 1080p and
// scale with the video.
export type TextStyle = {
    id: TextStyleId;
    label: string;
    font: FontId;
    weight: number;
    subtitleWeight: number;
    titleSize: number;
    subtitleSize: number;
    upper: boolean;
    tracking: number;
    italic: boolean;
    // How the title sits: plain text, on a box, or on a band across the frame.
    plate: 'none' | 'box' | 'band' | 'underline';
    align: 'center' | 'left';
};

export const textStyles: TextStyle[] = [
    { id: 'classic', label: 'Classic', font: 'inter', weight: 700, subtitleWeight: 500, titleSize: 84, subtitleSize: 36, upper: false, tracking: 0, italic: false, plate: 'none', align: 'center' },
    { id: 'bold', label: 'Bold', font: 'montserrat', weight: 800, subtitleWeight: 500, titleSize: 96, subtitleSize: 36, upper: true, tracking: 0.02, italic: false, plate: 'none', align: 'center' },
    { id: 'editorial', label: 'Editorial', font: 'playfair', weight: 800, subtitleWeight: 600, titleSize: 92, subtitleSize: 36, upper: false, tracking: 0, italic: true, plate: 'none', align: 'center' },
    { id: 'headline', label: 'Headline', font: 'bebas', weight: 400, subtitleWeight: 400, titleSize: 140, subtitleSize: 44, upper: true, tracking: 0.04, italic: false, plate: 'none', align: 'center' },
    { id: 'handwritten', label: 'Handwritten', font: 'caveat', weight: 700, subtitleWeight: 600, titleSize: 120, subtitleSize: 48, upper: false, tracking: 0, italic: false, plate: 'none', align: 'center' },
    { id: 'minimal', label: 'Minimal', font: 'inter', weight: 500, subtitleWeight: 500, titleSize: 64, subtitleSize: 28, upper: true, tracking: 0.18, italic: false, plate: 'underline', align: 'center' },
    { id: 'boxed', label: 'Boxed', font: 'sora', weight: 800, subtitleWeight: 600, titleSize: 80, subtitleSize: 34, upper: false, tracking: 0, italic: false, plate: 'box', align: 'center' },
    { id: 'ribbon', label: 'Ribbon', font: 'sora', weight: 800, subtitleWeight: 600, titleSize: 76, subtitleSize: 32, upper: true, tracking: 0.03, italic: false, plate: 'band', align: 'center' },
    { id: 'news', label: 'News', font: 'montserrat', weight: 800, subtitleWeight: 500, titleSize: 72, subtitleSize: 32, upper: false, tracking: 0, italic: false, plate: 'band', align: 'left' },
    { id: 'cinema', label: 'Cinema', font: 'fraunces', weight: 600, subtitleWeight: 600, titleSize: 88, subtitleSize: 30, upper: false, tracking: 0.06, italic: false, plate: 'none', align: 'center' },
];

export function textStyle(id: TextStyleId | undefined) {
    return textStyles.find((style) => style.id === id) ?? textStyles[0];
}

export const cardSizes = { small: 0.75, medium: 1, large: 1.3 } as const;

export function defaultCard(kind: 'title' | 'end', title: string): StoryCard {
    return {
        enabled: true,
        title: kind === 'title' ? title : 'Thanks for watching',
        subtitle: '',
        style: 'classic',
        color: '#ffffff',
        background: 'dim',
        backgroundColor: '#0d1512',
        size: 'medium',
        seconds: 3,
    };
}

export const captionPresets: { id: CaptionPreset; label: string; tip: string }[] = [
    { id: 'tag', label: 'Location tag', tip: 'A small box above the place on the map' },
    { id: 'lower-third', label: 'Lower third', tip: 'A caption bar near the bottom, with the place name' },
    { id: 'big-number', label: 'Big number', tip: 'A large figure with the place name under it' },
    { id: 'quote', label: 'Quote', tip: 'A quotation in the middle of the screen' },
    { id: 'headline', label: 'Headline', tip: 'A bold line across the top' },
];

export const entrances: { id: Entrance; label: string }[] = [
    { id: 'fade', label: 'Fade in' },
    { id: 'rise', label: 'Rise up' },
    { id: 'pop', label: 'Pop' },
    { id: 'none', label: 'No animation' },
];

export function defaultStory(): StorySettings {
    return { transition: 'none', transitionColor: '#0d1512', font: 'inter', accent: '#14b8a6' };
}

export function defaultMusic(): MusicSettings {
    return { track: 'journey', volume: 0.6, fadeSeconds: 2, duck: true };
}

// The pin library: id, plain label, and a search word or two.
export const pinLibrary: { type: CustomPin['type']; label: string }[] = [
    { type: 'place', label: 'Place' },
    { type: 'star', label: 'Star' },
    { type: 'heart', label: 'Favourite' },
    { type: 'flag', label: 'Flag' },
    { type: 'camera', label: 'Photo spot' },
    { type: 'landmark', label: 'Landmark' },
    { type: 'museum', label: 'Museum' },
    { type: 'mountain', label: 'Mountain' },
    { type: 'beach', label: 'Beach' },
    { type: 'tree', label: 'Park' },
    { type: 'hotel', label: 'Hotel' },
    { type: 'food', label: 'Food' },
    { type: 'coffee', label: 'Café' },
    { type: 'shop', label: 'Shop' },
    { type: 'home', label: 'Home' },
    { type: 'airport', label: 'Airport' },
    { type: 'train', label: 'Train' },
    { type: 'bus', label: 'Bus' },
    { type: 'port', label: 'Port' },
    { type: 'company', label: 'Company' },
    { type: 'project', label: 'Project' },
    { type: 'factory', label: 'Factory' },
    { type: 'school', label: 'School' },
    { type: 'hospital', label: 'Hospital' },
    { type: 'people', label: 'People' },
    { type: 'info', label: 'Info' },
    { type: 'warning', label: 'Warning' },
];

export const pinTypes = pinLibrary.map(({ type }) => type);

export function pinLabel(type: CustomPin['type']) {
    return pinLibrary.find((pin) => pin.type === type)?.label ?? 'Place';
}
