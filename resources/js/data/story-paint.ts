import type { Callout, CaptionPreset, Destination, Entrance, StoryCard, StorySettings } from '@/types/project';
import { cardSizes, fontStack, textStyle } from './story-styles';

// Paints the story elements that sit on top of the map: title and end cards,
// on-screen captions, the logo, and scene transitions. The studio preview and
// the video export call the same function, so what you see is what exports.
// Sizes are designed at 1080 pixels and scale with the frame.

export type Rect = { x: number; y: number; width: number; height: number };
export type Painted = { id: string; kind: 'title' | 'end' | 'caption' | 'logo' | 'transition'; rect: Rect; alpha: number };

export type CaptionItem = {
    id: string;
    text: string;
    preset: Exclude<CaptionPreset, 'tag'>;
    entrance: Entrance;
    start: number;
    end: number;
    place: string;
};

export type StoryFrame = {
    width: number;
    height: number;
    time: number;
    total: number;
    story: StorySettings;
    captions: CaptionItem[];
    // Scene start times after the first, where a transition plays.
    sceneStarts: number[];
    logo?: CanvasImageSource & { width: number; height: number };
    // A paused preview shows elements fully in place instead of mid-animation,
    // so a scene opened at its first moment still shows its text.
    still?: boolean;
};

// On-screen captions from the timeline's text blocks. Location tags stay on
// the map (StoryMarkers and the export's pin pass), so they are left out.
export function storyCaptions(blocks: { item: Callout; start: number; end: number }[], destinations: Destination[]): CaptionItem[] {
    const names = new Map(destinations.map(({ id, name }) => [id, name]));
    return blocks.flatMap(({ item, start, end }): CaptionItem[] => !item.preset || item.preset === 'tag' ? [] : [{
        id: item.id, text: item.text, preset: item.preset, entrance: item.entrance ?? 'fade', start, end, place: names.get(item.destinationId) ?? '',
    }]);
}

export function sceneStarts(stops: { start: number }[]) {
    return stops.slice(1).map(({ start }) => start);
}

// The part of the frame kept clear of edges (5% each side), where TVs and
// phone apps do not crop or cover text.
export function safeArea(width: number, height: number): Rect {
    const margin = Math.round(Math.min(width, height) * 0.05);
    return { x: margin, y: margin, width: width - margin * 2, height: height - margin * 2 };
}

const easeOut = (value: number) => 1 - (1 - value) ** 3;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

// Opacity, upward offset (share of the element height), and scale for an
// element shown from `start` to `end`. In over 0.45 s, out over 0.3 s.
export function entranceAt(kind: Entrance, time: number, start: number, end: number) {
    if (time < start || time > end) return { alpha: 0, rise: 0, scale: 1 };
    const enter = kind === 'none' ? 1 : easeOut(clamp01((time - start) / 0.45));
    const leave = kind === 'none' ? 1 : clamp01((end - time) / 0.3);
    const alpha = Math.min(enter, leave);
    if (kind === 'rise') return { alpha, rise: (1 - enter) * 0.6, scale: 1 };
    if (kind === 'pop') {
        const t = clamp01((time - start) / 0.45);
        const back = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
        return { alpha, rise: 0, scale: 0.8 + 0.2 * back };
    }
    return { alpha, rise: 0, scale: 1 };
}

// When the title and end cards show. The end card never starts before the
// title card ends, so a short video still shows both.
export function cardWindows(story: StorySettings, total: number) {
    const title = story.titleCard?.enabled && total > 0
        ? { start: 0, end: Math.min(total, Math.max(0.5, story.titleCard.seconds)) } : undefined;
    const end = story.endCard?.enabled && total > 0
        ? { start: Math.max(title?.end ?? 0, total - Math.max(0.5, story.endCard.seconds)), end: total } : undefined;
    return { title, end: end && end.end > end.start ? end : undefined };
}

export const transitionLength = 0.9;

// How far into a transition the video is at `time`, or undefined.
export function transitionAt(story: StorySettings, sceneStarts: number[], time: number) {
    if (story.transition === 'none') return undefined;
    for (const start of sceneStarts) {
        const progress = (time - (start - transitionLength / 2)) / transitionLength;
        if (progress >= 0 && progress <= 1) return { kind: story.transition, progress };
    }
    return undefined;
}

type Ctx = CanvasRenderingContext2D;

function font(ctx: Ctx, weight: number, size: number, family: string, italic = false) {
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${family}`;
}

function tracking(ctx: Ctx, size: number, amount: number) {
    if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${(size * amount).toFixed(1)}px`;
}

// Splits text into lines no wider than maxWidth (words longer than a line stay whole).
export function wrapText(measure: (text: string) => number, text: string, maxWidth: number, maxLines = 3) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (line && measure(next) > maxWidth) {
            lines.push(line);
            line = word;
        } else line = next;
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
        const kept = lines.slice(0, maxLines);
        kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
        return kept;
    }
    return lines;
}

function roundedRect(ctx: Ctx, { x, y, width, height }: Rect, radius: number) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
}

function hexAlpha(hex: string, alpha: number) {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!match) return `rgba(13, 21, 18, ${alpha})`;
    const value = parseInt(match[1], 16);
    return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function motionAt(frame: StoryFrame, kind: Entrance, start: number, end: number) {
    return entranceAt(frame.still ? 'none' : kind, frame.time, start, end);
}

function paintCard(ctx: Ctx, frame: StoryFrame, card: StoryCard, kind: 'title' | 'end', start: number, end: number, out: Painted[]) {
    const motion = motionAt(frame, 'rise', start, end);
    if (motion.alpha <= 0) return;
    const { width, height } = frame;
    const style = textStyle(card.style);
    const unit = Math.min(width, height) / 1080 * cardSizes[card.size];
    const safe = safeArea(width, height);
    const family = fontStack(card.font ?? style.font);
    const title = style.upper ? card.title.toUpperCase() : card.title;
    const subtitle = card.subtitle.trim();

    ctx.save();
    // Backgrounds fade with the card but do not move.
    if (card.background !== 'clear') {
        ctx.globalAlpha = motion.alpha;
        ctx.fillStyle = hexAlpha(card.backgroundColor, card.background === 'solid' ? 1 : 0.55);
        ctx.fillRect(0, 0, width, height);
    }
    ctx.globalAlpha = motion.alpha;
    const titleSize = style.titleSize * unit;
    const subtitleSize = style.subtitleSize * unit;
    font(ctx, style.weight, titleSize, family, style.italic);
    tracking(ctx, titleSize, style.tracking);
    const titleLines = title.trim() ? wrapText((text) => ctx.measureText(text).width, title, safe.width * 0.9, 3) : [];
    const titleWidth = Math.max(0, ...titleLines.map((line) => ctx.measureText(line).width));
    font(ctx, style.subtitleWeight, subtitleSize, family);
    tracking(ctx, subtitleSize, Math.max(0.02, style.tracking / 2));
    const subtitleLines = subtitle ? wrapText((text) => ctx.measureText(text).width, subtitle, safe.width * 0.85, 2) : [];
    const subtitleWidth = Math.max(0, ...subtitleLines.map((line) => ctx.measureText(line).width));
    const lineHeight = titleSize * 1.1;
    const gap = subtitleLines.length && titleLines.length ? subtitleSize * 0.7 : 0;
    const blockHeight = titleLines.length * lineHeight + gap + subtitleLines.length * subtitleSize * 1.3;
    const blockWidth = Math.max(titleWidth, subtitleWidth);
    const rise = motion.rise * subtitleSize * 2;
    const top = height / 2 - blockHeight / 2 + rise;
    const left = style.align === 'left' ? safe.x + subtitleSize : width / 2 - blockWidth / 2;
    const padX = subtitleSize * 0.9;
    const padY = subtitleSize * 0.6;
    const rect = { x: left - padX, y: top - padY, width: blockWidth + padX * 2, height: blockHeight + padY * 2 };

    if (style.plate === 'box') {
        roundedRect(ctx, rect, subtitleSize * 0.5);
        ctx.fillStyle = hexAlpha(frame.story.accent, 0.92);
        ctx.fill();
    } else if (style.plate === 'band') {
        ctx.fillStyle = hexAlpha(frame.story.accent, 0.92);
        ctx.fillRect(style.align === 'left' ? 0 : 0, rect.y, style.align === 'left' ? rect.x + rect.width : width, rect.height);
    }

    ctx.fillStyle = card.color;
    ctx.textBaseline = 'top';
    ctx.textAlign = style.align === 'left' ? 'left' : 'center';
    const anchorX = style.align === 'left' ? left : width / 2;
    if (style.plate === 'none' || style.plate === 'underline') {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = titleSize * 0.12;
        ctx.shadowOffsetY = titleSize * 0.03;
    }
    font(ctx, style.weight, titleSize, family, style.italic);
    tracking(ctx, titleSize, style.tracking);
    titleLines.forEach((line, index) => ctx.fillText(line, anchorX, top + index * lineHeight));
    let y = top + titleLines.length * lineHeight;
    if (style.plate === 'underline' && titleLines.length) {
        ctx.fillStyle = frame.story.accent;
        const lineWidth = Math.min(blockWidth, titleSize * 2.4);
        ctx.fillRect(style.align === 'left' ? left : width / 2 - lineWidth / 2, y + gap * 0.3, lineWidth, Math.max(2, titleSize * 0.06));
        ctx.fillStyle = card.color;
    }
    y += gap;
    font(ctx, style.subtitleWeight, subtitleSize, family);
    tracking(ctx, subtitleSize, Math.max(0.02, style.tracking / 2));
    subtitleLines.forEach((line, index) => ctx.fillText(line, anchorX, y + index * subtitleSize * 1.3));
    ctx.restore();
    out.push({ id: kind, kind, rect, alpha: motion.alpha });
}

function paintCaption(ctx: Ctx, frame: StoryFrame, item: CaptionItem, slot: number, out: Painted[]) {
    const motion = motionAt(frame, item.entrance, item.start, item.end);
    if (motion.alpha <= 0 || !item.text.trim()) return;
    const { width, height, story } = frame;
    const unit = Math.min(width, height) / 1080;
    const safe = safeArea(width, height);
    const family = fontStack(story.font);
    const measure = (text: string) => ctx.measureText(text).width;
    ctx.save();
    ctx.globalAlpha = motion.alpha;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    let rect: Rect;

    if (item.preset === 'lower-third') {
        const size = 46 * unit;
        const small = 28 * unit;
        font(ctx, 700, size, family);
        const lines = wrapText(measure, item.text, safe.width * 0.6, 2);
        const textWidth = Math.max(...lines.map(measure));
        font(ctx, 600, small, family);
        const placeWidth = item.place ? measure(item.place.toUpperCase()) : 0;
        const pad = size * 0.45;
        const boxWidth = Math.max(textWidth, placeWidth) + pad * 2 + 10 * unit;
        const boxHeight = lines.length * size * 1.15 + (item.place ? small * 1.4 : 0) + pad * 2;
        rect = { x: safe.x, y: safe.y + safe.height - boxHeight - slot * (boxHeight + 16 * unit), width: boxWidth, height: boxHeight };
        rect.y += motion.rise * boxHeight;
        ctx.fillStyle = 'rgba(13, 21, 18, 0.86)';
        roundedRect(ctx, rect, 10 * unit);
        ctx.fill();
        ctx.fillStyle = story.accent;
        ctx.fillRect(rect.x, rect.y, 10 * unit, rect.height);
        let y = rect.y + pad;
        if (item.place) {
            ctx.fillStyle = story.accent;
            tracking(ctx, small, 0.08);
            ctx.fillText(item.place.toUpperCase(), rect.x + pad + 10 * unit, y);
            y += small * 1.4;
        }
        tracking(ctx, size, 0);
        font(ctx, 700, size, family);
        ctx.fillStyle = '#ffffff';
        lines.forEach((line, index) => ctx.fillText(line, rect.x + pad + 10 * unit, y + index * size * 1.15));
    } else if (item.preset === 'big-number') {
        const size = 150 * unit;
        const small = 34 * unit;
        font(ctx, 800, size, family);
        const lines = wrapText(measure, item.text, safe.width * 0.8, 1);
        const textWidth = measure(lines[0] ?? '');
        rect = { x: safe.x, y: safe.y + safe.height - size * 1.05 - (item.place ? small * 1.5 : 0) - slot * size * 1.4, width: textWidth, height: size * 1.05 + (item.place ? small * 1.5 : 0) };
        const scale = motion.scale;
        ctx.translate(rect.x, rect.y + rect.height + motion.rise * rect.height);
        ctx.scale(scale, scale);
        ctx.translate(-rect.x, -(rect.y + rect.height));
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = size * 0.1;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(lines[0] ?? '', rect.x, rect.y);
        if (item.place) {
            font(ctx, 700, small, family);
            ctx.fillStyle = story.accent;
            tracking(ctx, small, 0.06);
            ctx.fillText(item.place.toUpperCase(), rect.x + size * 0.04, rect.y + size * 1.05);
        }
    } else if (item.preset === 'quote') {
        const size = 56 * unit;
        font(ctx, 600, size, family, true);
        const lines = wrapText(measure, `“${item.text.replace(/^["“]|["”]$/g, '')}”`, safe.width * 0.7, 4);
        const textWidth = Math.max(...lines.map(measure));
        const pad = size * 0.7;
        const boxHeight = lines.length * size * 1.25 + pad * 2 + (item.place ? size * 0.9 : 0);
        rect = { x: width / 2 - textWidth / 2 - pad, y: height / 2 - boxHeight / 2 + motion.rise * boxHeight, width: textWidth + pad * 2, height: boxHeight };
        ctx.fillStyle = 'rgba(13, 21, 18, 0.72)';
        roundedRect(ctx, rect, size * 0.4);
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        lines.forEach((line, index) => ctx.fillText(line, width / 2, rect.y + pad + index * size * 1.25));
        if (item.place) {
            font(ctx, 600, size * 0.5, family);
            ctx.fillStyle = story.accent;
            ctx.fillText(`— ${item.place}`, width / 2, rect.y + pad + lines.length * size * 1.25 + size * 0.3);
        }
    } else {
        const size = 58 * unit;
        font(ctx, 800, size, family);
        const lines = wrapText(measure, item.text, safe.width * 0.85, 2);
        const boxHeight = lines.length * size * 1.15 + size * 0.7;
        rect = { x: 0, y: safe.y + slot * (boxHeight + 12 * unit) - motion.rise * boxHeight, width, height: boxHeight };
        ctx.fillStyle = hexAlpha(story.accent, 0.92);
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        lines.forEach((line, index) => ctx.fillText(line, width / 2, rect.y + size * 0.35 + index * size * 1.15));
    }
    ctx.restore();
    out.push({ id: item.id, kind: 'caption', rect, alpha: motion.alpha });
}

export function logoRect(frame: Pick<StoryFrame, 'width' | 'height' | 'story' | 'logo'>): Rect | undefined {
    const settings = frame.story.logo;
    if (!settings || !frame.logo) return;
    const width = frame.width * settings.width;
    const height = width * frame.logo.height / Math.max(1, frame.logo.width);
    const x = Math.max(0, Math.min(frame.width - width, settings.x * frame.width - width / 2));
    const y = Math.max(0, Math.min(frame.height - height, settings.y * frame.height - height / 2));
    return { x, y, width, height };
}

export function paintStory(ctx: Ctx, frame: StoryFrame): Painted[] {
    const out: Painted[] = [];
    const { story, time, width, height } = frame;
    const slots = new Map<string, number>();
    for (const item of frame.captions) {
        if (time < item.start || time > item.end) continue;
        const slot = slots.get(item.preset) ?? 0;
        slots.set(item.preset, slot + 1);
        paintCaption(ctx, frame, item, slot, out);
    }

    const transition = transitionAt(story, frame.sceneStarts, time);
    if (transition) {
        ctx.save();
        ctx.fillStyle = story.transitionColor;
        if (transition.kind === 'fade') {
            const alpha = 1 - Math.abs(transition.progress * 2 - 1);
            ctx.globalAlpha = alpha;
            ctx.fillRect(0, 0, width, height);
            out.push({ id: 'transition', kind: 'transition', rect: { x: 0, y: 0, width, height }, alpha });
        } else {
            // A panel sweeps in from the left, covers the frame, and leaves to the right.
            const p = transition.progress;
            const from = p < 0.5 ? 0 : (p - 0.5) * 2 * width;
            const to = p < 0.5 ? p * 2 * width : width;
            ctx.fillRect(from, 0, to - from, height);
            out.push({ id: 'transition', kind: 'transition', rect: { x: from, y: 0, width: to - from, height }, alpha: 1 });
        }
        ctx.restore();
    }

    const logo = logoRect(frame);
    if (logo && frame.logo && story.logo) {
        ctx.save();
        ctx.globalAlpha = story.logo.opacity;
        ctx.drawImage(frame.logo, logo.x, logo.y, logo.width, logo.height);
        ctx.restore();
        out.push({ id: 'logo', kind: 'logo', rect: logo, alpha: story.logo.opacity });
    }

    const windows = cardWindows(story, frame.total);
    if (windows.title && story.titleCard) paintCard(ctx, frame, story.titleCard, 'title', windows.title.start, windows.title.end, out);
    if (windows.end && story.endCard) paintCard(ctx, frame, story.endCard, 'end', windows.end.start, windows.end.end, out);
    return out;
}
