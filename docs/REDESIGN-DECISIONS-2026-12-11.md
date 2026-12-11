# Eiffel 1887 redesign decisions (2026-12-11)

Owner decisions from the interactive discussion. Each item is closed; changes need a new superseding record.

| Item | Decision |
|---|---|
| EIF1-audience-en-uz-toggle | English is the primary language, with a Uzbek toggle. Hook and CTA copy is rewritten in both languages. |
| EIF2-hook-live-timelapse | Background time-lapse: the tower grows from the foundation to the flag in about 8 s (existing date mechanism). One strong headline over it: "2 years, 2 months, 5 days. 300 metres of iron." |
| EIF3-cta-watch-explore | Primary CTA "Watch it rise" (about 90 s, 10 chapters, no sound note under it). Secondary CTA "Explore the evidence" replaces "Tadqiqot rejimi". |
| EIF4-tour-controls-endcard | Tour controls: 10-dot chapter progress, pause, back, forward, Skip. End card: Explore the evidence, Replay, Share (copy link). A way back to the start screen. |
| EIF5-paper-light-theme | Add a light "archive paper" theme next to the sepia dark one; follows the system setting. Needs re-checks for both themes. |
| EIF6-publish-artifact-pages | Publish a public artifact and keep GitHub Pages in step. Confirm the exact artifact and visibility again right before publishing. The old artifact 5PFWN... was not in the account list on 2026-12-11. |
| EIF7-mobile-first-lite-mode | Mobile-first layout (card at the bottom, thumb-zone buttons), automatic lite mode when FPS is low (perf.mjs --low), poster and progress while loading. |

## Constraints that carry over
- Source of truth is `src/index.html`; build with `tools/build.py`, then `node tools/check.mjs` (152 checks, 4 sizes) must stay green.
- No CI, by the owner's 2026-11-11 decision; the merge gate is the local checks.
- Three.js 0.160.0 and fonts load from public CDNs (allowed by the artifact page policy).

## Implementation notes (same day, branch `feat/en-first-hook-redesign`)
- EIF3: the tour measures about 2 minutes (phases add up to about 123 s), so the note says "about 2 minutes", not 90 s.
- EIF5: the paper (light) palette already existed and the dark one followed the system setting. What was added is a manual
  theme button, saved in `localStorage`; the palette itself is unchanged.
- EIF4: Pause, Next and Skip already existed. Added: chapter dots (click to jump), Back, arrow-key and Space control, Share.
  Share uses the system share sheet on touch devices and copies the link on desktop.
- EIF2: the time-lapse costs shadow redraws while it runs (about 9 s); `perf.mjs --low` shows 17 fps idle during it.
- EIF7: lite mode (no shadows, no blur) starts only if frames stay under 30 fps at the lowest resolution.
  Coarse-pointer devices start with a pixel-ratio cap of 1.5.
- Browser checks: `check.mjs` now has 215 checks (was 152); Playwright's bundled Chromium 1255 does not start on this PC
  ("side-by-side configuration is incorrect"), so run with `CHROMIUM_PATH` set to the system Chrome.
