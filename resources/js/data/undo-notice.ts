// V7 undo toasts: after an edit removes something, a short notice says what
// went and offers Undo. This works out the wording from the project before
// and after the edit; it returns nothing when nothing was removed.

type Named = { id: string; name?: string; text?: string; label?: string };
export type RemovableState = {
    destinations: Named[];
    highlights: Named[];
    callouts: Named[];
    customPins: Named[];
    flowArrows: Named[];
};

const kinds: { key: keyof RemovableState; one: string; many: string }[] = [
    { key: 'destinations', one: 'place', many: 'places' },
    { key: 'highlights', one: 'highlight', many: 'highlights' },
    { key: 'callouts', one: 'text', many: 'texts' },
    { key: 'customPins', one: 'pin', many: 'pins' },
    { key: 'flowArrows', one: 'arrow', many: 'arrows' },
];

function shortName(item: Named) {
    const name = (item.name ?? item.text ?? item.label ?? '').trim();
    return name.length > 28 ? `${name.slice(0, 27).trimEnd()}…` : name;
}

export function removalNotice(before: RemovableState, after: RemovableState): string | undefined {
    const removed = kinds.flatMap(({ key, one, many }) => {
        const kept = new Set(after[key].map(({ id }) => id));
        const gone = before[key].filter(({ id }) => !kept.has(id));
        return gone.length ? [{ gone, one, many }] : [];
    });
    if (!removed.length) return undefined;
    const total = removed.reduce((sum, { gone }) => sum + gone.length, 0);
    if (removed.length === 1 && total === 1) {
        const [{ gone: [item], one }] = removed;
        const name = shortName(item);
        return name ? `Removed ${one} “${name}”` : `Removed a ${one}`;
    }
    // A place removed together with its own text and pins reads as the place.
    const places = removed.find(({ one }) => one === 'place');
    if (places && places.gone.length === 1 && removed.length > 1) {
        const name = shortName(places.gone[0]);
        return `Removed place${name ? ` “${name}”` : ''} and what was on it`;
    }
    return `Removed ${removed.map(({ gone, one, many }) => `${gone.length} ${gone.length === 1 ? one : many}`).join(', ')}`;
}
