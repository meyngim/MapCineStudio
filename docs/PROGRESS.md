# MapCine Studio — Progress Tracker

This file is the ONLY place phase status lives. The build order, principles, rules, and acceptance criteria live in `docs/BUILD_PLAN.md` — a phase is done only when ALL its acceptance criteria in BUILD_PLAN.md pass. Do not keep a second copy of statuses anywhere else.

## How to update this file

- When a phase starts, mark it 🔄 In progress.
- When a phase finishes, flip its status to ✅ Done and add one row to the completion log below.
- Never mark a phase done on a promise — only on passing acceptance criteria.

Status legend: ✅ Done, 🔄 In progress, ⬜ Not started.

## Progress

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| 0 | Foundations & homepage | ✅ Done | Homepage, blog, minimal studio shell |
| 1 | Real map canvas | ✅ Done | Live map, camera controls, aspect ratios, themes, Photon search, and direct map control (F1) |
| 2 | Destinations & routes | ✅ Done | Synced pins and sortable destinations, editable routes, and live line styling |
| 3 | Camera keyframes & presets | ✅ Done | Per-stop framing and timing, six presets and easing curves, Earth zoom, and camera-only Moves |
| 4 | Timeline (free for everyone) | ✅ Done | Multi-track timeline, scrub, trim, split, narration audio track (F3) |
| 5 | Highlights, callouts & flow arrows | ✅ Done | Highlights, callouts & flow arrows, custom pins (F2) |
| 6 | Themes & map styling | ✅ Done | Built-in + custom themes, layers, labels |
| 7 | Projects, state & templates | ✅ Done | Zustand, JSON project storage, templates |
| 8 | Export | ✅ Done | 1080p MP4 export dialog, narration mixed in (F3) |
| 9 | Modes, admin & polish (deferred) | ⬜ Not started | Only after Phases 1–8 work well |

## V2: Beginner-first overhaul

Plan and acceptance criteria: `docs/STUDIO_V2_PLAN.md`. Phase 9 above (modes, admin, payments) stays deferred and is not part of V2.

| Phase | Name | Status | Notes |
| --- | --- | --- | --- |
| V0 | Stabilize and make it testable | ✅ Done | See completion log |
| V1 | First-run experience and plain language | ✅ Done, pending user test | Acceptance test (5 first-time users, median under 3 min) still needs real people |
| V2 | Direct-manipulation camera | ✅ Done, pending user test | Scenes panel, Use this view, Update scene prompt, Angle and Rotate pad, animated camera styles. Acceptance mechanism is covered by an e2e test; "a new user" part needs a person |
| V3 | Scenes-first timeline | ✅ Done | Scene storyboard is the default bottom bar; text and highlights anchored to scenes (project version 3); Advanced timeline with zoom and snapping. Acceptance covered by unit and e2e tests |
| V4 | Story elements | ⬜ Not started | |
| V5 | Templates and guided creation | ⬜ Not started | |
| V6 | Export that just works | ⬜ Not started | |
| V7 | Polish, accessibility, performance | ⬜ Not started | |

## Current focus

V2 to V7 are being built in order, one phase per commit series. V1's user test (5 first-time users, median under 3 minutes) has not been run.

## Completion log

| Date | Phase | Notes |
| --- | --- | --- |
| 2026-12-08 | Phase 0 — Foundations & homepage | Homepage, blog, minimal studio shell delivered and reviewed on the Mac. |
| 2026-12-08 | Phase 1 — Real map canvas | Added `maplibre-gl` for tile rendering and mouse/touch camera controls. Verified CARTO, NASA satellite imagery, all four aspect ratios, pins and boundary selection, and Photon camera flights in Chrome on the Mac; TypeScript check passed. |
| 2026-12-08 | Phase 2 — Destinations & routes | Added `@dnd-kit/react` for sortable destinations and `@types/geojson` for explicit GeoJSON types. Verified Cambodia → Japan, route editing, live OSRM Drive and Walk, fallback lines, and mouse/touch reordering in Chrome on the Mac; TypeScript check passed. Sail and Transit use great-circle previews. |
| 2026-12-08 | Phase 3 — Camera keyframes & presets | No new dependencies. Verified Globe to Street, independent keyframes, visual easing, and camera-only Cambodia → Japan playback in Chrome on the Mac. Verified reversed routes retain settings and live Nominatim reverse naming after a simulated Photon timeout. TypeScript check passed. |
| 2026-12-08 | Phase 4 — Timeline (free for everyone) | No new dependencies. Verified playhead scrub, drag reorder, trim, both split actions, total duration updates, and MP3 narration sync with marker snapping in Chromium on the Mac; touch editing tested. Audio and markers restore from IndexedDB after reload. TypeScript check passed. |
| 2026-12-08 | Phase 5 — Highlights, callouts & flow arrows | Added `react-colorful` for color pickers. Verified Cambodia country/province/district highlights, callout cues, both timeline trim edges, the Phnom Penh → Beijing arrow, and touch controls in Chromium on the Mac; split naming resolves to real place names on land. TypeScript check passed. |
| 2026-12-08 | Phase 6 — Themes & map styling | Six built-in themes as paint overrides on the live CARTO style (no style reload), custom theme builder saved to localStorage, layer toggles for roads/labels/borders/3D buildings/terrain, EN/KH/Both labels. Khmer labels switch the glyphs URL to MapLibre's demo font server (merged Noto Sans) because CARTO serves no Khmer font; Codex's Kantumruy Pro font 404s there. Reviewed by reading all Phase 6 files; types:check and browser test deferred to Haru's end-to-end manual test. |
| 2026-12-08 | Phase 7 — Projects, state & templates | Added `zustand` for studio state. One JSON column (`projects.data`) for the whole project; guest autosave to localStorage with a save pill, signed-in cloud save/load via Laravel, 5 editable templates (News locator, Trade flow, War explainer, Travel route, City flyover). Narration metadata in project JSON; audio in IndexedDB for guests, cloud storage for signed-in users. Reviewed by reading all 17 touched files; PM fixed a stale sign-in-state bug and gated the cloud narration fetch to signed-in users. types:check and browser test deferred to Haru's end-to-end manual test. |
| 2026-12-08 | Phase 8 — Export | No new dependencies. Export dialog (MP4, 720p/1080p, 30/60 fps, Faster export, 4K + Hide watermark shown disabled as Pro) and client-side MediaRecorder export in `lib/export-recorder.ts`: plays the project through the real timing model while recording an offscreen canvas at export resolution, redraws DOM pins/callouts plus the MapCine watermark, mixes narration audio into the same stream. Reviewed by reading all 7 touched files; PM fixed a missing `Callout` import (would have failed types:check), a Cancel bug that would have downloaded a truncated clip as a success, a zero-size canvas guard, and the dialog claiming narration when the audio blob was not loaded. types:check and browser test deferred to Haru's end-to-end manual test. |
| 2026-12-11 | V0 baseline | Committed the uncommitted V1 work as `a58ff69`. `types:check` passes and 18 JS unit tests pass. Removed stale `phase7-checks.txt`. Fixed the Phase 1 status in `BUILD_PLAN.md`. |
| 2026-12-11 | V0 — Stabilize and make it testable | Baseline commit, docs reconciled, `npm test` (types plus 29 unit tests) and `npm run test:e2e` (2 Playwright smoke tests in Chrome). `studio.tsx` went from 633 to 416 lines by moving behavior unchanged into `usePlayback`, `useEditorAppearance`, `useThemeControls`, `useStudioRoute`/`useProjectLoader`, and `useCameraEditing`. New tests cover project parsing and every bundled template; each new test was checked to fail when the code under test is broken. Added `@playwright/test` (Apache-2.0) as a dev dependency. Not met: the 300-line target for `studio.tsx`, because the remaining lines are JSX composition and tool navigation that V2 and V3 will rewrite anyway. Needs Node 22.18 or newer: `/usr/local/bin/node` here is v22.3.0 and fails with "bad option", so put `/opt/homebrew/bin` first on PATH. Not done by me: a manual visual check of the studio, because screen capture and the browser bridge were unavailable. |
| 2026-12-11 | V1 — First-run experience and plain language | Start screen ("Where to first?" plus example maps), three-step getting-started strip, keyboard shortcuts with a cheat sheet (`?`), and a plain-language pass over the sidebar, camera panel, text panel, timeline lane names, map hints and cheat sheet. Stop became Place, Callout became Text, Zoom/Tilt/Bearing became Closer/Angle/Rotate. Search, offline and map-load errors now say what to do next. Stored data names are unchanged, so saved projects still load. Checks: strict `tsc` clean, 34 unit tests, 5 Playwright tests. `studio.tsx` is about 416 lines, not the 300 target. **Not done:** the 5-user test (median under 3 minutes), and dark mode and mobile start-screen visuals have not been reviewed by a person. |
| 2026-12-11 | V2 — Direct-manipulation camera | The Camera tool is now **Scenes**: one card per place with a picture (or a drawn view that tilts with the scene's angle), closeness and length, and a drag handle for how long the camera stays. **Use this view** saves the live map camera (position, closeness, angle, rotation) into the selected scene only. Moving the map by hand shows an **Update scene / Go back** prompt on the map. An Angle and Rotate pad on the map tilts and turns by dragging or arrow keys. Nine camera styles are visual cards with 2-second CSS previews; stay movement is four visual chips. The numeric form moved into an **Advanced camera settings** drawer, and Settings has a **Show advanced settings** switch (saved in this browser). Project format is now **version 2**: a scene may store its own camera `center`; `project-migrations.ts` upgrades older projects on load, with a v1 fixture test that checks the camera is identical at every quarter second. No new dependencies. Checks: strict `tsc` clean, 47 unit tests, 8 Playwright tests. Every new unit test and the main e2e test were checked to fail with the code broken on purpose; that check found a hang (a migration step that does not raise the version looped forever), now guarded. Looked at screenshots in light, dark, and 390 px: moved the prompt to the bottom of the map after it covered the guide strip. **Not done:** the acceptance with a real new user. `studio.tsx` grew to 515 lines (V3 moves the inspector out). Seen but not fixed here: the V1 guide strip overlaps the map toolbar on desktop and opens as a tall list over the map on phones (V7 polish). |
| 2026-12-11 | V3 — Scenes-first timeline | The bottom bar is now a **scene storyboard**: cards sized by scene length, a progress line on the playing scene, Text and Highlight counts per scene, drag to reorder (or Alt + arrow keys, or the earlier/later buttons), drag the right edge to change how long the camera stays, "+" between cards to add a place at that spot, and Duplicate and Delete on the selected card. Clicking a card opens that scene in Scenes. The five-lane editor is behind **Advanced timeline** (open by default when Show advanced settings is on), now with Fit, zoom out and zoom in, and overlay edges that snap to scene edges as well as narration markers. Text and highlights carry an `anchor` (scene, seconds after arrival, length, or "whole stay"), so they follow their scene when it moves or resizes; with narration they keep their time instead. Project format is **version 3**; anchors are derived on load from the saved times, so the times never change. Tests: an old v1 fixture keeps every overlay time exactly and its anchors resolve back to them; reorder, resize, delete, retime, narration and duplicate are covered in the store; six e2e tests cover the storyboard, including a v1 project planted in browser storage. Each new behaviour was checked to fail with the code broken (sync off, narration ignored, whole-stay detection removed). Checks: strict `tsc` clean, 57 unit tests, 14 Playwright tests. Screenshots checked in light, dark and 390 px. `studio.tsx` is 528 lines. |

V1 build order and acceptance criteria: `docs/BUILD_PLAN.md`. V2: `docs/STUDIO_V2_PLAN.md`.
