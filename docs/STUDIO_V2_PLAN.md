# MapCine Studio V2: Beginner-First Plan

Status: APPROVED 2026-12-10. Implementation starts with V0, then V1.
Scope: the core studio only (`/studio`). Auth, payments, admin, and pricing are out of scope.
This plan supersedes the build order in `docs/BUILD_PLAN.md`. That file stays as the record of what V1 set out to do. Phase status lives in `docs/PROGRESS.md`.

## 1. Goal

A person who has never edited video makes a good-looking map video in under 3 minutes, without reading help. The comparison is Canva versus Photoshop: the hard tool is hidden behind a few obvious choices, and the power is still there for people who go looking.

What Blender, After Effects, and DaVinci Resolve make hard for map animation, and the MapCine answer:

| Hard thing in pro tools | MapCine answer |
| --- | --- |
| Keyframes and graph editors | Pick a camera style. Move the map where you want it and press "Use this view". No numbers. |
| Multi-track timelines | A row of scene cards you reorder and resize. The track timeline is an optional advanced view. |
| Compositing text, shapes, and arrows | Drag-and-drop elements with ready-made styles. |
| Syncing animation to a voiceover | Drop markers while listening. Scenes snap to them. (Already built.) |
| Render settings and codecs | Pick a destination (TikTok, YouTube, Instagram). The settings are chosen for you. |

## 2. Audit: what V1 actually is (2026-12-10)

Checked by reading the code. I could not capture screenshots (no display capture, browser bridge not paired), so visual findings still need a look in the browser.

Healthy:
- `npm run types:check` passes. 18 JS unit tests pass (flight math, place search, undo history).
- The engine is strong: timeline model, flight math, hold motions, undo/redo, autosave, narration sync, place index, six templates.

Problems that block beginners:
1. **Camera is set with numbers.** Zoom, Tilt, Bearing, Hold (s), Flight speed (x) are number inputs in `CameraPanel.tsx`. There is no "use the current map view as this shot". Dragging the map does not change a shot.
2. **Six tool tabs, each with its own form.** Place, Camera, Route, Highlight, Callout, Theme. The user must know the vocabulary (keyframe, easing, bearing) before starting.
3. **No first-run guidance.** The empty state is a search box and one hint line. Templates sit behind a top-bar button.
4. **Timeline is hidden by default** (`tracksExpanded` is false) and, when open, shows five technical lanes. Nothing resembles a storyboard.
5. **Highlights and callouts use absolute seconds.** If a scene is retimed or reordered, overlays do not follow. Beginners will see captions appear on the wrong scene.
6. **Almost no shortcuts.** Only undo/redo and M (marker). No Space for play/pause, no Delete, no Duplicate, no arrow-key scrub.
7. **Thin content.** Callout text only. No title card, no text styles or fonts, no logo or image, no background music, no sound, no transitions, no icon or sticker pins beyond five types.
8. **Export is real-time recording** (`MediaRecorder` of a canvas). A 30-second video takes 30 seconds, can drop frames, and MP4 depends on the browser, so some users get WebM.
9. **Structure risk.** `pages/studio.tsx` is 633 lines with about 25 `useState` calls and many cross-wired handlers. Every new feature makes this harder to change safely.
10. **Process risk.** 31 modified and 12 untracked files are uncommitted on top of the last commit. Docs disagree: `BUILD_PLAN.md` marks Phase 1 as "Next" while `PROGRESS.md` says all of 1 to 8 are done. `phase7-checks.txt` reports a type error that no longer exists. There are no component or end-to-end tests, and PHP tests cover only auth.

## 3. Product principles for V2

1. **Show, don't configure.** Every setting has a visual preview or a live result on the map. Numbers are an "Advanced" section.
2. **One main path.** Where to? → Pick a style → Add words → Play → Download. Every other tool is reachable but never required.
3. **Scenes, not tracks.** The unit a user thinks in is "a scene" (one place, one view, some time). Overlays belong to a scene.
4. **Good by default.** A project with only two places already looks cinematic with no edits.
5. **Safe to explore.** Undo everywhere, autosave, and a "Reset this scene" button.
6. **Plain words.** Zoom/Tilt/Bearing become Closer, Angle, Rotate. Hold becomes "Stay here for". Easing becomes "Motion feel" with animated previews.
7. **Power stays.** Keep per-stop keyframes, easing, narration markers, and the free multi-track timeline, moved behind an Advanced switch.

## 4. Phases

Each phase ships working software, passes `npm run types:check` and the test suite, and gets a PROGRESS.md row. Work one phase at a time.

### Phase V0: Stabilize and make it testable
Goal: a safe base to change.
- Commit the current uncommitted work as a baseline commit before any change.
- Reconcile docs: fix the Phase 1 status in `BUILD_PLAN.md`, delete `phase7-checks.txt`, document `scripts/` and `public/place-index/`.
- Split `pages/studio.tsx`: move playback, tool selection, and overlay handling into hooks (`use-playback`, `use-studio-tools`), leaving the page as composition.
- Add Playwright with a smoke test: open studio, add two places, play, open export. Add unit tests for `timeline.ts` and `project-data.ts` parsing.
- Add a stable `data-testid` convention for studio controls.
Acceptance: clean git tree, one command runs types + unit + smoke tests, `studio.tsx` under 300 lines, no behavior change.

### Phase V1: First-run experience and plain language
Goal: a stranger knows what to do in 5 seconds.
- Start screen when the project is empty: big "Where to first?" search, "Pick a map to start" template cards with previews, and "Start from scratch".
- A 3-step guide strip: 1 Places, 2 Style, 3 Preview and Download. It shows progress and next action, and can be dismissed.
- Rename UI vocabulary across panels (Closer / Angle / Rotate / Stay here for / Motion feel). Keep technical names in tooltips and Advanced.
- Keyboard shortcuts and a `?` cheat sheet: Space play/pause, Left/Right scrub, Delete, Cmd/Ctrl+D duplicate, S split, M marker, Cmd/Ctrl+Z undo.
- Friendlier empty, error, and offline states (search offline, tiles failed, no routing result).
Acceptance: usability test with 5 first-time users, task "make a 2-stop video and download it", median under 3 minutes with no help. (Run on Haru's friends or family; record times.)

### Phase V2: Direct-manipulation camera
Goal: shape the shot by moving the map, as in a phone camera app.
- Scenes panel replaces the Camera form as the default. Each scene card shows a thumbnail of its view, the place name, and its length.
- "Use this view" captures the current map center, zoom, tilt, and rotation into the selected scene. Selecting a scene flies the map to it, and manual moves show an "Update scene" prompt.
- Big visual camera styles (Globe to Street, Slow Push In, and others) with 2-second animated previews.
- On-canvas tilt and rotate gizmo and a "Scene length" drag handle. Numeric fields move to an Advanced drawer.
Acceptance: a new user changes the angle of one scene by dragging the map and pressing one button, and only that scene changes.

### Phase V3: Scenes-first timeline
Goal: a Canva-like storyboard that still scales to pro editing.
- Default bottom bar: a horizontal row of scene cards with play head, drag to reorder, drag edge to resize, "+" between cards to add a stop, and per-scene duplicate and delete.
- Overlays (callouts, highlights, arrows) get `anchor: { sceneId, offset, length }` and follow their scene when it moves or resizes. Migrate existing absolute timings on load. Bump the project JSON version with a migration test.
- "Advanced timeline" toggle opens the existing multi-track view. Add snapping to scene edges and narration markers, zoom in and out, and ripple edits.
Acceptance: reorder or resize a scene and its callout stays with it. Old saved projects open and look the same.

### Phase V4: Story elements (the Canva layer)
Goal: make it look finished without design skill.
- Title and end cards with 10 text styles, a font list (Latin and Khmer), and size, color, and background options.
- Text callouts with styled presets (lower third, big number, location tag, quote).
- Logo and image overlay (upload, position by dragging, corner presets).
- Larger pin and icon library, with custom colors and labels.
- Background music: upload or choose from a small licensed library, with volume, fade, and an automatic dip under narration.
- Scene transitions (cut, fade, wipe) and an entrance animation choice per element.
- Brand kit: save colors, fonts, and logo once and apply to any project.
Acceptance: a user makes a branded 3-scene video with title, lower-third captions, logo, and music without opening an Advanced section.

### Phase V5: Templates and guided creation
Goal: start from something good.
- Template gallery with categories (Travel, News, Trade, Explainer, Real estate, Education), animated previews, and 15+ templates.
- "Swap stops" flow: after choosing a template, the user replaces each placeholder place by name, and the template restyles automatically.
Acceptance: pick a template, replace 3 stops, export, under 2 minutes.

### Phase V6: Export that just works
Goal: predictable, fast, correct video.
- Destination presets: YouTube 16:9, TikTok/Reels/Shorts 9:16, Instagram feed 4:5, Square 1:1. Each sets aspect, resolution, frame rate, and safe-zone guides on the canvas.
- Deterministic frame-by-frame export with WebCodecs and an MP4 muxer, so a result no longer depends on real-time playback and frames cannot drop. Keep the MediaRecorder path as a fallback for browsers without WebCodecs.
- Preload tiles for every scene before recording. Show progress, time left, a cancel button, and a preview before download.
- Extra outputs: poster image, GIF or short loop, and WebM for transparency later.
Acceptance: a 30-second 1080p export finishes in well under 30 seconds on a recent laptop, has no dropped frames, and plays in QuickTime, Chrome, and a phone.

### Phase V7: Polish, accessibility, and performance
Goal: feels solid on every device.
- Touch and tablet pass: large targets, bottom sheet for the inspector, pinch on the canvas.
- Accessibility pass: focus order, screen reader names, contrast in both appearances, reduced motion.
- Performance budget: first load, interaction latency during playback, memory after a long session. Add a profile check to the test run.
- Khmer UI language option for the studio chrome.
- Contextual tips (shown once each), undo toasts, and an in-app "Help" with a short video per feature.
Acceptance: Lighthouse accessibility above 95 on `/studio`, no long task above 200 ms during playback in the smoke test, usability test from V1 repeated with the same or better time.

### Later (not in this plan)
3D city flyovers, server-side 4K render, real-time collaboration, desktop app.

## 5. Order and dependencies

V0 first. V1 and V2 can overlap after V0. V3 needs V2 (scenes). V4 needs V3 (anchored overlays). V5 needs V4 (elements to make templates look good). V6 can start any time after V0 but is best after V4 so it exports the full element set. V7 runs last.

## 6. Risks

- Scene anchoring changes the saved project shape. Mitigation: version field, migration on load, snapshot tests of old projects.
- WebCodecs support and codecs differ by browser. Mitigation: feature-detect, keep the recorder fallback, test in Chrome, Safari, and Firefox.
- Licensing for fonts, music, and icons. Mitigation: only OFL fonts and CC0 or licensed audio, record each source in `docs/ASSETS.md`.
- Free tile and routing services have rate limits. Mitigation: configurable endpoints (already done for Photon), caching, clear offline messages.
- Scope growth. Mitigation: each phase has a hard acceptance test and ships on its own.

## 7. Decisions (Haru, 2026-12-10)

1. Main editing view: scene cards. The multi-track timeline becomes the Advanced view.
2. Baseline: commit the existing uncommitted work as one baseline commit before any change.
3. Audience for templates and copy: travelers and creators and news and explainers, equally (default, not asked).
4. The AI "Describe your story" helper is out of scope and removed from V5.
5. Start order: V0, then V1.

## 8. Deviations made while building (and why)

Each phase may change the plan where a simpler path is better for beginners. They are listed here so the plan stays honest.

V2:
- **Camera styles change the whole video.** The plan implied per-scene styles. The engine's presets always set every place (the old "Style for this place" label was wrong, and is now "Preset for all places" in Advanced). Per scene, the beginner picks "Movement while here" (Still, Float, Push in, Circle) and frames the view with Use this view.
- **Scene pictures are not saved.** A scene card shows a real picture once the map has shown that scene in this session (selecting it, or Use this view). Before that it shows a drawn view that tilts and turns with the scene's camera. Pictures stay out of the project JSON so saved projects do not grow.
- **The "Scene length" handle changes how long the camera stays.** Travel time between places stays on the Route tool and in Advanced, because it depends on the travel mode.
- **Project version 2.** Use this view can frame a scene off-centre, so a keyframe may store `center`. This needed a version bump earlier than planned (the plan only expected one in V3).
- **Map navigator buttons use plain words** (Closer, Farther, More angle, Less angle, Flat and north up), with the camera term in the tooltip.

V3:
- **Anchors count from arrival, not from the scene start.** `offset` is measured from the moment the camera arrives at the place, so a caption still appears on arrival when the travel before it gets longer. Text that fills the whole stay is marked `fit: 'stay'` and grows and shrinks with the scene. New text from the Text tool fills the stay by default.
- **With narration, text follows the voice.** In a project with narration, text and highlights keep their times when scenes move (they are cued to the audio), and only their anchors update. This matches what the trip-duration tool already did.
- **Saved times stay as the source the player reads.** `startSeconds` and `endSeconds` remain on every overlay and are re-resolved by the store after each scene edit, so playback, export and the old track editor needed no changes. The version 3 migration step only bumps the number; anchors are derived on load from the saved times, which keeps old projects identical.
- **No separate ripple switch.** Scenes are sequential, so resizing one already pushes the rest, and anchored text now moves with them. That is the ripple edit; a toggle would only add a choice beginners do not need.
- **Zoom is Fit, − and +.** The old "Detail" button is replaced by zoom steps of 1.5×.
- **The camera-style badge** that sat under the play bar when the timeline was closed now shows only in the Advanced timeline header, since the storyboard took its place.

V4:
- **Music is made by code, not a licensed library.** Five tracks are generated and synthesized in the browser, so there is no audio file and no licence to manage. Upload covers anything else. Uploaded music lives in the browser (IndexedDB) and does not travel with a cloud-saved project yet.
- **Title and end cards overlay the video** rather than adding time: the title shows over the opening, the end card over the last place. This keeps the scene timing and the V3 anchors unchanged. The end card never starts before the title card ends.
- **No "cut" transition.** The plan listed cut, fade and wipe. A map flight has no cut to make, so the choices are None (fly straight through), Fade and Wipe, played as each scene starts.
- **Logo and brand kit live in Titles**, not Theme: the Theme panel's title "Map appearance" is a stable label and is about the map itself.
- **Entrance animations play in motion only.** A paused preview shows text settled in place, so opening a scene at its first moment still shows its caption.

V5:
- **Previews are drawn, not recorded.** Each card shows a small animated route map made from the template's own places and theme colours, instead of a video clip. It costs nothing to load and is always in step with the template.
- **"Restyles automatically" means the template's look stays and follows the new places.** Replacing a place keeps the scene, so the camera style, timing, captions, title card, music and transitions stay; names in text are swapped, and rings and pins move with their place. Camera zoom is kept from the template rather than recomputed for the new place's size.
- **Templates are not versioned project files.** They are built in code at load time, so they always use the current project version.

V6:
- **Safe zones are shown in the export dialog, not on the canvas.** Picking a destination shows a small drawing of the frame with the edges that app covers. Guides on the editing canvas are left for V7 if users ask for them.
- **Preview before download** means the video is made first, shown in the dialog with a player, then downloaded with one click, instead of downloading automatically.
- **No GIF or short loop yet.** The poster ("cover picture") is built. GIF needs an encoder dependency or a slow hand-written one, and is not needed for the core flow; WebM with transparency stays "later".
- **Speed target missed.** A 30 s 1080p export takes a little longer than 30 s on an M1 Pro (35 s video in 41 s), not "well under". It no longer drops frames and does not need the tab to stay visible. Further speed would come from not re-rendering the whole studio on every frame.

V7:
- **Help has text, not videos.** Each tool has a short how-to and a Show me button that opens it. Short videos need recording and hosting; they can be added to the same entries later.
- **No separate bottom sheet on phones.** The phone layout already stacks the map (sticky) above the tools; V7 made the tools one row, kept touch targets at least 52 × 48 px and fixed the overlaps instead of adding a draggable sheet. Pinch zoom on the map is MapLibre's own and was not changed.
- **Khmer covers the chrome only.** Panel contents stay English for now; the Settings menu says so. The translator falls back to English, so nothing breaks when a string is missing, and a unit test lists any chrome text without a translation.
- **Accessibility is checked with axe-core, not Lighthouse.** It is the same rule engine, run in the e2e suite on every main state; the Lighthouse score itself still needs a run in a normal browser.
- **The long-task budget runs on its own.** The performance tests run after the rest of the suite so other workers' video exports do not distort the measurement (`npx playwright test performance --no-deps` runs them alone).
