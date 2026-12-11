# MapCine Studio — Build Order Plan (V1, historical)

> This is the record of the V1 build. Phases 0 to 8 below are done. The active plan is `docs/STUDIO_V2_PLAN.md` (beginner-first overhaul, phases V0 to V7). Phase status lives in `docs/PROGRESS.md`.

MapCine is a public, easy-to-use map animation platform. It takes the hard work
normally done in Blender, After Effects, or DaVinci Resolve for map and city
animation and makes it as easy as Canva made design — without copying Canva's
UI/UX, and without copying Mappi's UI either. V1 is map animation first.
3D city / block-to-block animation is a later version (v2).

Haru's goal, in his words: transform the hard thing in After Effects, Blender,
and DaVinci Resolve into something easy to use in MapCine.

## How this document is used

This is the single source of truth for building the MapCine studio.

- Haru uses Muse as product manager. Muse writes the task prompts for other
  AI models (ChatGPT, Gemini, and others). Those models do the implementation.
- Muse then reviews and fixes their work against the acceptance criteria in
  this document. A phase is done only when ALL of its acceptance criteria pass.
- Work one phase at a time, in order. Do not skip ahead to a later phase.
- When a phase finishes, update its status in `docs/PROGRESS.md`. The progress file is the
  progress record — if it is not updated, the phase is not done.

## Rules for anyone working from this document

1. Work one phase at a time, in order. Do not skip ahead.
2. A phase is done only when ALL its acceptance criteria pass.
3. Update `docs/PROGRESS.md` when a phase finishes (flip the status and add a row to the completion log).
4. Keep code clean and split into small files: one component per file, single
   responsibility, composition-only page files. No thousand-line files.
5. Verify by reading files back after every change, and run
   `npm run types:check` on the Mac before calling a phase done.
6. Do not touch `.env`, credentials, auth, database migrations, or
   `composer.json` unless the phase explicitly says so.
7. Do not create extra docs unless Haru asks.
8. Do not copy Mappi's UI verbatim. Learn from its patterns, keep our own
   layout, teal brand, and Sora headings.
9. Do not guess at Mappi Pro features (they were not visible — paid). If a
   Pro detail is needed, ask Haru.
10. Use a proven library instead of building a commodity feature yourself;
  build custom only where it is MapCine's edge. Record the package and the
  reason in the phase notes.

## 1. Product principles

- **Easy first.** A new user makes their first map video in minutes, with no
  tutorial. The benchmark is Mappi's empty state: "Where to first?" plus a
  search box plus example templates.
- **Learn from Mappi, do not copy it.** Take the good patterns: the empty
  state, a simple destinations list, a contextual route panel, a visual
  aspect-ratio picker, a floating canvas toolbar, and an always-visible play
  bar. Keep our own layout, teal brand, and Sora headings.
- **Where MapCine beats Mappi — our edge, do not lose these:**
  - The multi-track timeline is FREE for everyone. Mappi locks it behind Pro.
  - Per-stop camera keyframes with zoom, tilt, bearing, hold time, flight
    speed, and easing. Mappi only has 1x zoom per destination.
  - Camera-only moves with no route line, car, or walking animation.
  - Highlights and data callouts for news, trade, and war explainers.
  - Cambodia province and district highlighting. Mappi only shows the
    country boundary.
  - Free 1080p export.
  - Narration-first timing. The animation is timed to the voiceover, not the other way round: upload narration, listen while you build, and set each scene's timing to the voice.
- **Free must be genuinely useful.** Simple/Pro mode and the Free/Pro plan
  come LATER, only after each feature works well. No payments in the studio yet.
- **Use libraries, build only what is ours.** For any commodity problem, use a
  proven package instead of building it ourselves — map rendering, state,
  drag-and-drop, color picking, video capture. Build custom only where it is
  MapCine's edge: the camera keyframes and presets, the timeline model, the
  project format, the themes, and the export flow. We ship faster and with
  fewer bugs this way.

## 2. Tech stack & conventions

- **Stack:** Laravel 13 + Inertia.js 3 + React 19 + TypeScript + Tailwind CSS 4
  + MySQL. MapLibre GL JS for the map. Zustand for studio state (not Inertia
  props). The project timeline is stored as ONE JSON column in MySQL.
- **Accounts:** guest mode first — no sign-up required to try, browser
  autosave. Laravel auth later for cloud-saved projects.
- **Fonts:** Sora headings, Inter body, Kantumruy Pro Khmer. Fraunces italic
  only for the hero accent words "on a map".
- **Colors:** dark base `#0D1512`, primary teal `#0D9488` / `#14B8A6`,
  secondary cyan `#06B6D4`. **Icons:** lucide-react only, no emoji icons.
- **Map data:** tiles from CARTO or self-hosted Protomaps PMTiles. Place search
  with Photon / Nominatim — NOT Google Places. Routes with OSRM for
  drive/walk, great-circle arcs for flights. Cambodia boundaries as GeoJSON
  prepared with QGIS/GDAL from GADM/OSM.
- **Code rules:** one component per file, single responsibility,
  composition-only page files, static data in `resources/js/data/`, studio
  components in `resources/js/components/mapcine/studio/`.
- **Packages & libraries:** prefer a proven package over building the same
  thing ourselves. Before adding one, check: actively maintained, permissive
  license (MIT / Apache / BSD — check before adding, avoid copyleft/GPL for
  this commercial product), TypeScript support, small bundle size, fits the
  React + Tailwind stack. Record the package name and the reason in the phase
  notes. Do NOT add a package for something trivial (a 10-line helper) or for
  our core edge (camera keyframes, timeline model, project JSON — those we
  build). Suggested starting set (not mandates — swappable with
  justification): `maplibre-gl` for the map, `zustand` for studio state,
  `@dnd-kit/*` for drag-to-reorder in the destinations list and timeline,
  `react-colorful` for color pickers in highlights and the theme builder, and
  the browser-native `MediaRecorder` for video capture (no library needed).

## 3. Build order — the phases

### Phase 0 — Foundations & homepage ✅ Done

- **Goal:** the product has a home, a blog, and a studio shell to build on.
- **Deliverables:**
  - Homepage: Header, Hero, Collaborators, UseCases, HowItWorks, Features,
    Templates, Presets, Pricing, FAQ, Footer.
  - Blog: `/blog` listing and `/blog/{slug}` article pages, 6 static posts.
  - Minimal studio shell at `/studio`: top bar, toolbar, MapMock canvas with
    camera-preset chips, static timeline.
  - Sora / Inter / Kantumruy Pro fonts, teal theme, header "Start creating"
    button linking to `/studio` for logged-in and logged-out users.
- **Files touched:** `resources/js/pages/welcome.tsx`, `blog.tsx`,
  `blog-show.tsx`, `studio.tsx`, `resources/js/components/mapcine/*`,
  `resources/js/data/homepage.ts`, `resources/js/data/blog.ts`,
  `routes/web.php`, `resources/views/app.blade.php`, `resources/css/app.css`.
- **Acceptance criteria:**
  - A user can load the homepage, open `/blog`, open one article, and open
    `/studio` with no 404.
  - A user can click "Start creating" in the header and land on the studio.
- **Out of scope:** the real map, real editing, real export, admin dashboard.
- **Notes:** `npm run types:check` still has to be run once on the Mac. The
  Blog 404 was fixed by removing a stale route cache — lesson: run
  `php artisan optimize:clear` after adding routes, and do not run
  `php artisan optimize` / `route:cache` in local dev without clearing first.

### Phase 1 — Real map canvas ✅ Done

- **Goal:** the studio canvas becomes a real, interactive map.
- **Deliverables:**
  - Real MapLibre GL JS map replacing the MapMock (CARTO or Protomaps tiles).
  - Pan, zoom, tilt, and bearing controls on the map.
  - Aspect-ratio switcher: 16:9 / 9:16 / 4:5 / 1:1, as a visual picker with
    little rectangles (like the Mappi reference, our own layout).
  - Map theme: Light, Dark, Satellite.
  - Place search box (Photon / Nominatim) that flies the map to the result.
  - **NEW FEATURE F1 — Direct map control:** the user can pick a specific
    area on the map itself instead of only searching. Click anywhere on the
    map to drop a destination pin there. Drag to pan, scroll or pinch to
    zoom. Click a country, province, or district to select it. Must work
    with mouse AND touch.
- **Files to touch:** `package.json` (add `maplibre-gl`),
  `resources/js/components/mapcine/studio/StudioCanvas.tsx` (replace MapMock),
  `resources/js/components/mapcine/studio/AspectPicker.tsx` (new),
  `resources/js/components/mapcine/studio/PlaceSearch.tsx` (new),
  `resources/js/data/map.ts` (new, map themes and defaults).
- **Acceptance criteria:**
  - A user can pan, zoom, tilt, and rotate the real map.
  - A user can switch between 16:9, 9:16, 4:5, and 1:1 and the canvas
    changes shape immediately.
  - A user can build a trip by clicking places on the map without typing
    any search query.
  - A user can search for a place by name and the map flies to it.
- **Out of scope:** destinations list, routes, keyframes, timeline editing,
  highlights, export. (Search results may be used to add a destination in
  Phase 2 — in this phase, search only moves the camera.)

### Phase 2 — Destinations & routes

- **Goal:** places in order, connected by routes the user can style.
- **Deliverables:**
  - Destinations list: add, remove, reorder by drag, Clear all. Each
    destination card shows name, icon, boundary color, and zoom level.
  - A route segment between each pair of stops with travel mode: Fly
    (direct flight path), Drive (follows roads), Walk (follows walking
    paths), Sail (follows shipping lanes), Transit (follows public transit).
  - Per-route duration slider with a default per travel mode, and a typed
    duration field to override it.
  - Line style: Solid / Dashed / Dotted, line color, line width.
  - Route detail panel with General / Line / Icon tabs (same idea as the
    Mappi reference, our own layout). General = travel mode + duration.
    Line = show line toggle, style, color, width. Icon = the moving icon.
  - Great-circle arcs for flights, OSRM routing for drive/walk.
- **Files to touch:**
  `resources/js/components/mapcine/studio/DestinationsPanel.tsx` (new),
  `resources/js/components/mapcine/studio/RoutePanel.tsx` (new),
  `resources/js/components/mapcine/studio/StudioToolbar.tsx`,
  `resources/js/types/project.ts` (new, destination and route types),
  `resources/js/pages/studio.tsx` (lift destinations state here for now).
- **Acceptance criteria:**
  - A user can add Cambodia, then Japan, and see a red arc between them.
  - A user can change the route to Fly 2.5s and the preview updates.
  - A user can change travel mode, duration, line style, color, and width,
    and the map preview updates immediately.
  - A user can drag destinations to reorder them and the route follows.
- **Out of scope:** camera keyframes, timeline editing, highlights,
  callouts, themes, export.

### Phase 3 — Camera keyframes & presets

- **Goal:** the camera is fully controllable, stop by stop.
- **Deliverables:**
  - Per-stop keyframes: zoom, tilt, bearing, hold time, flight speed per
    segment.
  - A visual easing picker (not numbers only): slow push in, fast dive,
    smooth, and the other easings the project uses.
  - Preset library as editable keyframe sets: Globe to Street, Slow Push In,
    Fast Dive, Orbit, Flyover, Pan Across. Picking a preset fills the
    keyframes; the user can then edit any of them.
  - Earth zoom opening as an optional first segment.
- **Files to touch:**
  `resources/js/components/mapcine/studio/CameraPanel.tsx` (new),
  `resources/js/components/mapcine/studio/EasingPicker.tsx` (new),
  `resources/js/data/camera-presets.ts` (new),
  `resources/js/types/project.ts` (keyframe types).
- **Acceptance criteria:**
  - A user can pick the "Globe to Street" preset and watch it play.
  - A user can edit one keyframe (for example the tilt at one stop) and only
    that stop changes.
  - A user can create a Move segment that flies the camera between two places
    with NO route line, car, or walking animation.
  - A user can pick an easing visually and feel the difference in playback.
- **Out of scope:** timeline editing, highlights, callouts, themes, export.

### Phase 4 — Timeline (free for everyone)

- **Goal:** a multi-track editor timeline that every user gets, free.
- **Deliverables:**
  - Multi-track timeline with Camera, Route, Highlight, and Text/Callout
    tracks.
  - Scrubbing with a playhead synced to the map preview; play/pause and a
    time display in the style `0:03 / 0:06`.
  - Reorder, trim, split, and change segment duration by dragging.
  - Total duration updates automatically as segments change.
  - **Narration audio track (F3).** Upload a narration audio file (MP3, WAV, M4A, OGG) and hear it in the studio. The audio shows as a waveform track on the timeline; play/pause and scrubbing move the map preview and the voice together, in sync. While listening, the user can drop timing markers at narration cues and snap segment starts/ends to them, so each scene lands on the right sentence. V1 has ONE narration track per project. Recording a voiceover directly in the studio is later, not in this phase. For guest mode the audio file itself stays in browser storage (IndexedDB / object URL); only its metadata (filename, duration, markers) is stored in the project JSON — cloud audio upload comes with Phase 7.
- **Files to touch:**
  `resources/js/components/mapcine/studio/StudioTimeline.tsx` (rebuild from
  the static version),
  `resources/js/components/mapcine/studio/TimelineTrack.tsx` (new),
  `resources/js/components/mapcine/studio/PlayBar.tsx` (new).
- **Acceptance criteria:**
  - A user can drag the playhead and the map preview follows it.
  - A user can drag a segment to a different time, trim it, and split it.
  - A user can change a segment's duration and the total time updates.
  - A user can do all of this without any paywall — no "Upgrade to Pro"
    lock on the timeline.
  - A user can upload a narration MP3, press play, and hear the voice while the map animation plays in sync; scrubbing the playhead moves both together; a segment snapped to a narration marker starts exactly when that sentence starts.
- **Out of scope:** highlights, callouts, themes, export, cloud saves.

### Phase 5 — Highlights, callouts & flow arrows

- **Goal:** tell a story on the map, not just show a trip.
- **Deliverables:**
  - Highlight segment: fill a country, province, or district from GeoJSON.
  - **NEW FEATURE F2 — Land-area highlight with color changer and size
    control:** the user selects any land area (a country, province, or
    district, or a custom drawn shape / circle), picks a fill color, opacity,
    border color, and border width, and adjusts its size — a radius slider
    for circular highlights, resize handles for drawn shapes. Show the area
    in km² where the data allows it. The highlight is a timeline segment
    with a start and end time, so it appears and disappears on cue.
  - Custom pins for companies, projects, factories, ports, and other places.
  - Data callouts (number, date, label) tied to the timeline, appearing when
    the camera arrives.
  - Animated flow arrows for trade and investment: direction, animated
    dashes, pulse, speed, and count.
- **Files to touch:**
  `resources/js/components/mapcine/studio/HighlightPanel.tsx` (new),
  `resources/js/components/mapcine/studio/CalloutPanel.tsx` (new),
  `resources/js/components/mapcine/studio/FlowArrowPanel.tsx` (new),
  `resources/js/data/boundaries.ts` (new, GeoJSON sources for Cambodia
  provinces/districts and countries),
  `resources/js/types/project.ts` (highlight, callout, arrow types).
- **Acceptance criteria:**
  - A user can highlight Cambodia in any color they pick and resize the
    highlight.
  - A user can watch the highlight appear on cue during playback.
  - A user can add a callout "$2.4B trade" that appears when the camera
    arrives at the place.
  - A user can draw a flow arrow from Phnom Penh to Beijing and set its
    direction and speed.
- **Out of scope:** themes, custom theme builder, export, cloud saves.

### Phase 6 — Themes & map styling

- **Goal:** the map can look like the user's brand, not just Mappi's.
- **Deliverables:**
  - Built-in themes: Poipet Insider navy/orange, Dark, Light, Minimal,
    Vintage, Satellite.
  - Custom theme builder: land, water, roads, borders, and labels colors.
    Users can save their own brand theme.
  - Layer toggles: roads, labels, borders, 3D buildings, terrain.
  - Label language: English, Khmer, or both. Khmer labels need tiles that
    contain `name:km` — not every free tile source has it, so verify the
    chosen source first.
- **Files to touch:**
  `resources/js/components/mapcine/studio/ThemePanel.tsx` (new),
  `resources/js/data/themes.ts` (new),
  `resources/js/components/mapcine/studio/StudioCanvas.tsx`.
- **Acceptance criteria:**
  - A user can switch themes and the live map recolors instantly.
  - A user can build a custom theme and save it.
  - A user can turn roads, labels, borders, 3D buildings, and terrain on
    and off.
  - A user can switch labels to Khmer where the tile data has Khmer names.
- **Out of scope:** export, cloud saves, 3D city.

### Phase 7 — Projects, state & templates

- **Goal:** work is saved, and new users can start from an example.
- **Deliverables:**
  - Zustand store for all studio state (migrate the studio from local React
    state to Zustand — the timeline needs frequent, fine-grained updates).
  - Project saved as ONE JSON column in MySQL. Do not normalize every
    keyframe into separate tables.
  - Guest mode with browser autosave. Laravel auth for cloud saves.
  - Templates page: "Start from an example — pick a trip, then swap the
    stops and make it yours." Our templates (not Mappi's): News locator,
    Trade flow Phnom Penh → Beijing, War & conflict explainer, Travel route,
    City flyover (v2). The reference templates are Around the World, Japan's
    Golden Route, Classic Italy, and Greek Island Hopping.
  - Project JSON stores narration metadata (filename, duration, timing markers) per F3; the audio file itself is uploaded to cloud storage for signed-in users, and stays in browser storage for guests.
- **Files to touch:** `resources/js/stores/studio-store.ts` (new, Zustand),
  `app/Models/Project.php` + migration for the projects table (this phase
  MAY touch the database — the only phase allowed to so far),
  `routes/web.php` (project save/load routes),
  `resources/js/data/templates.ts` (new),
  `resources/js/pages/studio.tsx`.
- **Acceptance criteria:**
  - A user can refresh the page and the project is still there.
  - A user can open a template and get an editable project, not a video.
  - A user can save a project while logged in and open it again later.
- **Out of scope:** export, Simple/Pro mode, payments, admin dashboard.

### Phase 8 — Export

- **Goal:** a finished project becomes a video file.
- **Deliverables:**
  - Export dialog with these options (same options as the Mappi export
    reference, our own layout and wording): File type MP4 Video, Quality
    slider 720p / 1080p / 4K, Frame rate 30 / 60 fps, Faster export toggle
    ("Exports quicker. Thin lines and labels look slightly softer."),
    Hide watermark toggle, Download button.
  - V1 export is client-side MediaRecorder: 1080p MP4, 16:9 and 9:16, with
    the MapCine watermark on Free. 4K and no-watermark are Pro (later).
  - Narration audio (F3) is mixed into the exported MP4 (MediaRecorder audio stream), so the downloaded video has the voiceover in it. If a project has no narration, export works exactly as before.
- **Files to touch:**
  `resources/js/components/mapcine/studio/ExportDialog.tsx` (new),
  `resources/js/lib/export-recorder.ts` (new, MediaRecorder logic),
  `resources/js/components/mapcine/studio/StudioTopBar.tsx`.
- **Acceptance criteria:**
  - A user can export a 6-second project and download a 1080p MP4.
  - A user can play the downloaded file and it shows the map animation
    correctly.
  - A user can pick 16:9 or 9:16 and get a video in that shape.
  - A project with narration downloads as a 1080p MP4 with the voiceover audible and in sync with the animation.
- **Out of scope for V1:** server rendering, transparent export, 4K export
  (Pro, later).

### Phase 9 — Modes, admin & polish (deferred)

Do this ONLY after Phases 1–8 work well. Do not start it early.

- **Goal:** pricing, administration, and the long-term platform.
- **Deliverables:**
  - Simple/Pro mode and the Free/Pro plan, with payments. Free: $0,
    unlimited 1080p exports, core themes, five destinations per map,
    country/region highlights, MapCine watermark. Pro: no watermark, 4K,
    satellite, custom themes, unlimited destinations, Earth zoom opening.
  - Admin dashboard. The `/dashboard` route already exists — build the page
    only after the studio works.
  - Responsive and mobile polish pass for the whole studio.
  - Desktop app: Electron or Tauri preferred over Flutter (the studio is
    already React + MapLibre; Flutter would mean a rewrite). Flutter only
    for a mobile viewer later.
  - 3D city animation (v2): moving from one building or block to another,
    from a 3D city to a country map, or the reverse.
  - 4K server render (headless Chrome + ffmpeg) and transparent export.
- **Acceptance criteria:** decided when this phase starts, with Haru.
- **Out of scope:** everything in Phases 1–8 — this phase does not redo them.

## 4. Segment types (glossary — use these exact names in code and UI)

- **Move:** camera only, no route line, car, or walking animation. The user
  controls the timing between one or multiple places.
- **Route:** fly / drive / walk / sail / transit between stops.
- **Hold:** stay on one place while a callout or highlight plays.
- **Highlight:** fill a country, province, district, or custom land area.
- **Callout:** show a number, date, or label on the map.

## 5. What "done" means for any phase

- All acceptance criteria pass in the browser at `http://127.0.0.1:8000/`.
- `npm run types:check` passes on the Mac.
- No console errors on the happy path.
- `docs/PROGRESS.md` is updated (status flipped, completion log row added).
- Haru has reviewed it.

## 6. Reference material

- Mappi studio screenshots shared by Haru on 2026-12-08 (free version,
  mappi.studio/create): empty state, destinations list, route settings,
  aspect-ratio picker, themes panel, timeline upsell, travel modes, route
  detail panels (General / Line / Icon), export dialog, example templates
  page (Around the World, Japan's Golden Route, Classic Italy, Greek Island
  Hopping, Route 66).
- What to take from them: the ease-of-use patterns listed in Section 1.
- What NOT to take: their layout, colors, or paywall placement.
- Pro features were not visible (paid). Do not guess at them; ask Haru if a
  Pro detail is needed.
- Haru's own test route in Mappi was Cambodia → Japan, Fly, 2.5s, red line.
