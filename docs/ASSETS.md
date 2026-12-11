# Assets and licences

Every font, sound, icon and library the studio ships or loads, with where it comes from and its licence. Add a row here before adding an asset.

## Fonts (all SIL Open Font License 1.1)

All fonts load from Google Fonts. The app layout loads Inter, Sora, Fraunces and Kantumruy Pro. The studio adds the story fonts the first time it opens (`resources/js/lib/story-assets.ts`, list in `resources/js/data/story-styles.ts`).

| Font | Used for | Source | Licence |
|---|---|---|---|
| Inter | UI, captions, title styles | fonts.google.com/specimen/Inter | OFL 1.1 |
| Sora | Display text, Boxed and Ribbon styles | fonts.google.com/specimen/Sora | OFL 1.1 |
| Fraunces | Cinema style | fonts.google.com/specimen/Fraunces | OFL 1.1 |
| Montserrat | Bold and News styles | fonts.google.com/specimen/Montserrat | OFL 1.1 |
| Playfair Display | Editorial style | fonts.google.com/specimen/Playfair+Display | OFL 1.1 |
| Bebas Neue | Headline style | fonts.google.com/specimen/Bebas+Neue | OFL 1.1 |
| Caveat | Handwritten style | fonts.google.com/specimen/Caveat | OFL 1.1 |
| Kantumruy Pro | Khmer UI and captions | fonts.google.com/specimen/Kantumruy+Pro | OFL 1.1 |
| Battambang | Khmer body text | fonts.google.com/specimen/Battambang | OFL 1.1 |
| Moul | Khmer titles | fonts.google.com/specimen/Moul | OFL 1.1 |

Khmer rendering in these fonts still needs a check by a Khmer reader (see PROGRESS.md).

## Music

No audio files are shipped. The five built-in tracks (Journey, Calm, Upbeat, Newsroom, Ambient) are generated in the browser from note patterns in `resources/js/data/music.ts` and synthesized with the Web Audio API (`resources/js/lib/music-render.ts`). They are MapCine's own work and free to use in exported videos. There is no third-party licence to track.

Music that users upload stays in their browser (IndexedDB) and is their responsibility; the Music panel says so.

## Icons

| Asset | Source | Licence |
|---|---|---|
| Pin and UI icons | lucide-react (already a dependency) | ISC |

## Libraries added during the V2 to V7 overhaul

| Library | Version | Used for | Licence | Source |
|---|---|---|---|---|
| mp4-muxer | 5.2.2 (exact) | Writes the MP4 file from WebCodecs output in the frame-by-frame export (V6) | MIT | github.com/Vanilagy/mp4-muxer |
| @axe-core/playwright (dev only, with axe-core 4.10) | 4.10.2 (exact) | Accessibility checks in the e2e tests (V7); not shipped to users | MPL-2.0 | github.com/dequelabs/axe-core-npm |

The Khmer studio chrome (V7) uses Kantumruy Pro, already listed above.

V4 uses only browser APIs (Canvas 2D, Web Audio, IndexedDB). V6 encodes with the browser's own WebCodecs H.264 and AAC encoders; no codec is shipped.
