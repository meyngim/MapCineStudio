import type { ProjectData } from './project-data';

// Narration media and its cues live in an independent asset lifecycle (local
// storage or account upload). Replaying a map edit must not replace that asset.
export type ProjectSnapshot = Pick<ProjectData, 'title' | 'destinations' | 'routes' | 'keyframes' | 'tripCameraPreset' | 'earthZoomOpening'
    | 'highlights' | 'callouts' | 'flowArrows' | 'customPins' | 'themeSettings' | 'story'>;

// `story` is always present as a key (even when undefined) so undoing back to
// a project without story elements removes them.
export function snapshotProject(state: ProjectSnapshot): ProjectSnapshot {
    const { title, destinations, routes, keyframes, tripCameraPreset, earthZoomOpening, highlights, callouts, flowArrows, customPins, themeSettings, story } = state;
    return { title, destinations, routes, keyframes, tripCameraPreset, earthZoomOpening, highlights, callouts, flowArrows, customPins, themeSettings, story };
}

function sameSnapshot(first: ProjectSnapshot, second: ProjectSnapshot) {
    return (Object.keys(first) as (keyof ProjectSnapshot)[]).every((key) => {
        const left = first[key];
        const right = second[key];
        return left === right || JSON.stringify(left) === JSON.stringify(right);
    });
}

const historyLimit = 80;
const mergeWindowMs = 900;

export function createProjectHistory() {
    let past: ProjectSnapshot[] = [];
    let future: ProjectSnapshot[] = [];
    let lastGroup: { id: string; at: number } | undefined;

    function endGroup() {
        lastGroup = undefined;
    }

    return {
        status: () => ({ canUndo: past.length > 0, canRedo: future.length > 0 }),
        endGroup,
        reset() {
            past = [];
            future = [];
            endGroup();
        },
        record(before: ProjectSnapshot, after: ProjectSnapshot, group?: string, at = Date.now()) {
            if (sameSnapshot(before, after)) return false;
            const merge = group !== undefined && lastGroup?.id === group && at - lastGroup.at <= mergeWindowMs;
            if (!merge || !past.length) {
                past.push(before);
                if (past.length > historyLimit) past.shift();
            }
            future = [];
            if (sameSnapshot(past[past.length - 1], after)) {
                past.pop();
                endGroup();
            } else {
                lastGroup = group === undefined ? undefined : { id: group, at };
            }
            return true;
        },
        undo(current: ProjectSnapshot) {
            endGroup();
            const previous = past.pop();
            if (previous) future.push(current);
            return previous;
        },
        redo(current: ProjectSnapshot) {
            endGroup();
            const next = future.pop();
            if (next) past.push(current);
            return next;
        },
        // A place-name lookup is metadata for the original add/duplicate edit,
        // not a new edit; retain the resolved name on both sides of history.
        resolveName(id: string, name: string) {
            function rename(saved: ProjectSnapshot): ProjectSnapshot {
                if (!saved.destinations.some((stop) => stop.id === id)) return saved;
                return { ...saved, destinations: saved.destinations.map((stop) => stop.id === id ? { ...stop, name } : stop) };
            }
            past = past.map(rename);
            future = future.map(rename);
        },
    };
}
