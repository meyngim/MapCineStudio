import type { StoreApi } from 'zustand';
import { collectProjectData, parseProjectData } from './project-data';
import type { ProjectData } from './project-data';
import type { StudioStore } from './studio-store';

// Preserve both spaces created during the design trial, including their audio.
export type BrowserDraftSlot = 'primary' | 'previous';

const draftKeys: Record<BrowserDraftSlot, string> = {
    primary: 'mapcine.project.redesign.v1',
    previous: 'mapcine.project.v1',
};
export const draftNarrationDatabases: Record<BrowserDraftSlot, string> = {
    primary: 'mapcine-studio-redesign',
    previous: 'mapcine-studio',
};

export function readGuestDraft(slot: BrowserDraftSlot): ProjectData | undefined {
    try {
        const raw = localStorage.getItem(draftKeys[slot]);
        if (!raw) return;
        const parsed = parseProjectData(JSON.parse(raw));
        return parsed.destinations.length || parsed.title !== 'Untitled map' || parsed.narration
            || parsed.highlights.length || parsed.customPins.length ? parsed : undefined;
    } catch {
        return;
    }
}

export function resolveBrowserDraft(explicitPrevious: boolean): BrowserDraftSlot {
    if (explicitPrevious) return 'previous';
    // When this browser never used the redesign, simply keep using its
    // existing draft and matching narration database. No copy or deletion.
    return readGuestDraft('primary') || !readGuestDraft('previous') ? 'primary' : 'previous';
}

export function writeGuestDraft(slot: BrowserDraftSlot, json: string): void {
    localStorage.setItem(draftKeys[slot], json);
}

// Subscribes to the store and saves the project 800 ms after the last
// project-data change. UI-only changes (active tool, selection) do not
// trigger a save, and a project that is already saved is not rewritten.
export function startAutosave(store: StoreApi<StudioStore>): () => void {
    let timer: number | undefined;
    const unsubscribe = store.subscribe((state, previous) => {
        const next = JSON.stringify(collectProjectData(state));
        const changed = next !== JSON.stringify(collectProjectData(previous));
        const completedSave = state.lastSavedJson !== previous.lastSavedJson
            && previous.saveStatus === 'saving' && state.saveStatus === 'saved';
        if (!changed && !completedSave) return;
        window.clearTimeout(timer);
        // Undo may have returned to the last saved state while a different
        // revision was in flight. Reconcile against the committed revision.
        if (next !== state.lastSavedJson) {
            timer = window.setTimeout(() => { void store.getState().saveProject(); }, 800);
        }
    });
    return () => {
        window.clearTimeout(timer);
        unsubscribe();
    };
}
