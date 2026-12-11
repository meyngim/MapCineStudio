// Saved projects live in browser localStorage and in the projects.data JSON
// column, so an old project can arrive at any time. Each step upgrades the
// raw JSON by one version. Steps never delete what the user made: they only
// add fields, and an old project must look the same after the upgrade.
//
// Version history:
//   1  The original format (Phases 1 to 8, V0, V1).
//   2  V2: a camera keyframe may carry `center`, set by "Use this view".
//      Nothing to convert: a missing center means "look at the place".
//   3  V3: highlights and callouts carry an `anchor` to their scene, so they
//      follow it when scenes are reordered or resized. Older projects only
//      have absolute times; parseProjectData derives each anchor from those
//      times after the scenes are parsed (it needs the built timeline), so the
//      times themselves never change and the video looks the same.
//   4  V4: story elements in an optional `story` object (title and end cards,
//      logo, music, transitions, caption font and colour), text items may
//      carry `preset` and `entrance`, and pins have more types. All new
//      fields are optional and missing means the version 3 look, so there
//      is nothing to convert.

export const currentProjectVersion = 4;

type RawProject = Record<string, unknown>;
type Step = (project: RawProject) => RawProject;

const steps: Record<number, Step> = {
    1: (project) => ({ ...project, version: 2 }),
    2: (project) => ({ ...project, version: 3 }),
    3: (project) => ({ ...project, version: 4 }),
};

// Projects without a number are treated as version 1, the first format.
export function projectVersion(project: RawProject): number {
    const { version } = project;
    return typeof version === 'number' && Number.isInteger(version) && version >= 1 ? version : 1;
}

// A step that does not raise the version would loop forever and freeze the
// studio on load, so the loop stops (and says so) if a step does not advance.
export function migrateProject(project: RawProject): RawProject {
    let current = project;
    let version = projectVersion(current);
    while (version < currentProjectVersion) {
        const step = steps[version];
        if (!step) break;
        current = step(current);
        const next = projectVersion(current);
        if (next <= version) throw new Error(`Project migration from version ${version} did not advance.`);
        version = next;
    }
    return current;
}
