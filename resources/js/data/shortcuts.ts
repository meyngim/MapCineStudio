// Keyboard shortcuts for the studio. The mapping is a pure function so it can
// be tested without a browser; hooks/use-studio-shortcuts.ts adds the DOM guards.
export type ShortcutAction =
    | 'togglePlay' | 'back' | 'forward' | 'backBig' | 'forwardBig' | 'toStart' | 'toEnd'
    | 'split' | 'deleteStop' | 'showShortcuts';

export type KeyLike = { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean };

export const scrubStep = 1;
export const scrubBigStep = 5;

export function resolveShortcut(event: KeyLike): ShortcutAction | undefined {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
        case ' ': return event.shiftKey ? undefined : 'togglePlay';
        case 'ArrowLeft': return event.shiftKey ? 'backBig' : 'back';
        case 'ArrowRight': return event.shiftKey ? 'forwardBig' : 'forward';
        case 'Home': return 'toStart';
        case 'End': return 'toEnd';
        case 's': case 'S': return event.shiftKey ? undefined : 'split';
        case 'Delete': return 'deleteStop';
        case '?': return 'showShortcuts';
        default: return undefined;
    }
}

// Where the playhead lands after a scrub action, clamped to the project.
export function scrubTarget(action: ShortcutAction, time: number, total: number) {
    const delta = { back: -scrubStep, forward: scrubStep, backBig: -scrubBigStep, forwardBig: scrubBigStep }[action as 'back'];
    if (action === 'toStart') return 0;
    if (action === 'toEnd') return total;
    if (delta === undefined) return undefined;
    return Math.max(0, Math.min(total, Math.round((time + delta) * 100) / 100));
}

export const shortcutGroups: { title: string; items: { keys: string[]; label: string }[] }[] = [
    {
        title: 'Playback',
        items: [
            { keys: ['Space'], label: 'Play or pause' },
            { keys: ['←', '→'], label: 'Move 1 second' },
            { keys: ['Shift', '←', '→'], label: 'Move 5 seconds' },
            { keys: ['Home', 'End'], label: 'Jump to start or end' },
        ],
    },
    {
        title: 'Editing',
        items: [
            { keys: ['S'], label: 'Split the selected scene at the playhead' },
            { keys: ['Delete'], label: 'Remove the selected place (Undo brings it back)' },
            { keys: ['⌘ Z', 'Ctrl Z'], label: 'Undo' },
            { keys: ['⇧ ⌘ Z', 'Ctrl Y'], label: 'Redo' },
            { keys: ['M'], label: 'Add a narration marker (while the timeline is focused)' },
        ],
    },
    {
        title: 'Map',
        items: [
            { keys: ['Option', 'click'], label: 'Add a place where you click (Alt on Windows)' },
            { keys: ['Enter'], label: 'In Pick places mode, add a place at the map center' },
            { keys: ['Esc'], label: 'Leave Pick places mode or close this list' },
            { keys: ['?'], label: 'Show these shortcuts' },
        ],
    },
];
