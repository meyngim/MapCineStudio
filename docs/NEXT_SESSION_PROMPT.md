# Handoff prompt for the next session (phases V2 to V7)

Paste everything below the line into a new chat session.

---

You are continuing a product overhaul of MapCine Studio, a Laravel + Inertia + React/TypeScript web app, at `/Users/HaruMalik/Desktop/AnajakSoftware-Products/MapCine/mapcine-studio`. You are working with Haru, the owner. Act as a senior full-stack engineer and product designer. Be autonomous and finish what you start.

## Goal

First-time users must be able to make a map animation without Blender, After Effects, or DaVinci skills, the way Canva simplified Photoshop. Beginner-first, simple, visual. Power features stay, but move behind an "Advanced" switch.

## Scope

- Only the core `/studio` experience. No auth, accounts, or payments.
- No AI "Describe your story" helper. Haru removed it from the plan.
- Template audience: travelers and creators, and news and explainers, equally.

## Read these first, in this order

1. `docs/STUDIO_V2_PLAN.md`: the plan. Phases V0 to V7, product principles, risks, decisions.
2. `docs/PROGRESS.md`: status table and completion log.
3. `docs/BUILD_PLAN.md`: the original build plan and acceptance criteria.
4. `git log --oneline | head -30`: recent history. The latest commit should be `d112034` (V1 done).

If the working tree is not clean when you start, tell Haru what is uncommitted before changing anything.

## Status

- V0 (stabilize and make testable): done.
- V1 (first-run experience and plain language): built and committed. Its acceptance test (5 first-time users, median under 3 minutes to make and download a 2-place video) needs real people and has not been run. Start-screen screenshots exist in `/Users/HaruMalik/.rayu/scratch/shots/` (desktop light, 390px mobile). Nobody has judged them, and dark mode was never captured. Do not claim V1 is user-validated.
- V2 to V7: not started. Do them in order, one phase at a time.

## What you are doing

Complete phases V2 to V7 as written in `docs/STUDIO_V2_PLAN.md`:

- V2 Direct-manipulation camera: scene cards, a "Use this view" button, an "Update scene" prompt, animated camera-style previews, numeric fields moved to an Advanced drawer.
- V3 Scenes-first timeline: scene cards as the default bottom bar, overlays anchored to scenes, project JSON version bump with a migration and a migration test, the existing multi-track timeline behind an "Advanced timeline" toggle.
- V4 Story elements: title and end cards, text presets, logo and image overlay, bigger pin library, background music, transitions, brand kit.
- V5 Templates and guided creation: gallery with 15+ templates, "swap stops" flow.
- V6 Export that just works: destination presets, deterministic WebCodecs export with a MediaRecorder fallback, tile preloading, progress, preview.
- V7 Polish, accessibility, performance: touch pass, accessibility, performance budget, Khmer UI option, contextual tips.

You may deviate from the plan when you find a better way for beginners. Record the deviation and the reason in the docs.

## How to work

1. Make a todo list per phase and keep it current.
2. Per phase: implement, run all checks, update `docs/PROGRESS.md` (status row and a completion log entry), and commit. Commit small and often.
3. Move to the next phase on your own once the checks pass and the docs are updated. Do not wait for approval between phases. Stop and ask Haru only if a decision would materially change the product and the plan does not already answer it (a new paid dependency, a licensing question, deleting user data, a change of scope).
4. At the end of each phase, send Haru a short report: what changed, what you verified, what you could not verify. Keep it under 8 lines.
5. Be honest. If a plan target is not met (for example the V0 target of `studio.tsx` under 300 lines ended at about 416), say so in the docs instead of hiding it. Never mark an acceptance test as passed if it needs real users or devices you cannot reach.
6. Use plain words for all user-facing copy. Say "Place" not "Stop", "Text" not "Callout", "Closer / Angle / Rotate" not "Zoom / Tilt / Bearing". Put the technical name in a tooltip.
7. Don't touch saved-data field names without a migration. Saved projects live in browser localStorage and in the `projects.data` JSON column. Old projects must open and look the same. Any change to the project shape needs a version bump, a migration on load, and a test with a snapshot of an old project.
8. Only add dependencies that are open source and necessary. Record the license. Fonts must be OFL. Audio must be CC0 or properly licensed. Record every asset source in `docs/ASSETS.md`.

## Checks (all must pass before each commit)

Run with Node 22.18 or newer. On this machine start every shell with:

```
export PATH=/opt/homebrew/bin:$PATH
```

`/usr/local/bin/node` is v22.3.0 and fails with "bad option".

```
npm test                        # type check + 34 unit tests
npx tsc --noEmit --noUnusedLocals   # strict check, must be clean
npm run test:e2e                # 5 Playwright tests
```

The e2e tests need both dev servers running: `php artisan serve` on `127.0.0.1:8000` and `npm run dev` (Vite) on `5173`. Check they are up before running e2e.

For each new feature, add a test. After writing a test, break the code on purpose and confirm the test fails, then restore it. Do this for new unit tests and for any guard logic (for example the keyboard shortcut "ignore keys while typing" guard).

## Gotchas learned so far

- Playwright role queries match the accessible name as a substring. Renaming a label can make a test match two elements. Use `exact: true` or give the element a distinct name.
- Keep these labels stable, or update the e2e tests with them: "Place list" (region), "Map appearance", "Search for a place", "Play timeline", "Export", and the guide strip step buttons.
- The `edit` tool rejects a whole batch if any entry has identical old and new text. Check batches for no-ops.
- Edit files with the edit, apply_patch, or write tools. Do not use Python or `sed -i`, except for a temporary mutation check that you restore right away.
- Screen capture and the browse extension may be unavailable. Use Playwright for screenshots and put them in `$RAYU_SCRATCH_DIR`.
- Long commands move to the background after 3 seconds. Wait for them and read the exit code. Do not trust a grep that prints nothing.
- `studio.tsx` is about 416 lines. Hooks already extracted: `use-playback`, `use-editor-appearance`, `use-theme-controls`, `use-project-loader`, `use-camera-editing`, `use-studio-shortcuts`. Prefer adding hooks over growing the page.

## Things only Haru can do

Tell Haru plainly, near the end of each relevant phase, which of these are still open. Do not block on them.

- V1 acceptance: usability test with 5 first-time users, median under 3 minutes.
- V1 visual review: start-screen screenshots in light, dark, and mobile.
- V6 acceptance: play the exported MP4 in QuickTime and on a phone.
- V7 acceptance: Lighthouse accessibility above 95 on `/studio`, and the repeated usability test.
- V4 and V7: any Khmer text and Khmer fonts should be checked by a Khmer reader.

## Definition of done

All phases V2 to V7 are built, committed, and listed in `docs/PROGRESS.md` with honest notes. Checks pass. A final report to Haru lists what was verified by tests, what was verified by looking at screenshots, and what still needs a human.
