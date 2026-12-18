# Map and mobile usability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the daylight map and route overlays readable, and put touch-friendly forecast controls and notices where they do not cover results.

**Architecture:** Keep map layers, popup behavior, and map credits in `TripMap.tsx`. Move the existing notice into the route rail in `App.tsx`; use `styles.css` to adapt the map and forecast controls to phones without changing the forecast component's state or API.

**Tech Stack:** React 18, TypeScript, MapLibre GL 5, Vite, CSS, Chrome DevTools.

**Spec:** `docs/superpowers/specs/2026-12-18-map-mobile-design.md`

## Global Constraints

- Keep the current tile provider, backend, weather and risk rules, dark app shell, and route comparison layout.
- Preserve route selection, checkpoint details, dismissible notices, the forecast slider, play/pause, and the heatmap toggle.
- Add no frontend dependencies. Verify in Chrome at desktop width and at a 390 × 844 touch viewport; check a 320 px phone width for overflow.
- Preserve existing working-tree changes. Do not commit unless separately requested.

## Review Focus

- Routes on shared pavement: the solid selected line is visually on top; choosing an alternate on a distinct segment still works (Task 1).
- Two nearby checkpoints: labels yield when crowded; dots stay tappable, and zooming in separates them (Task 1).
- Heatmap compositing: both routes and town names stay readable with the overlay on as well as off (Task 1).
- Long notices and forecast labels: text wraps without covering results or producing horizontal page scroll (Task 2).
- Keyboard and touch: map credits, zoom, popup dismissal, and forecast controls are usable without depending on hover (Tasks 1–2).

---

### Task 1: Daylight map, route hierarchy, checkpoints, and credits

**Files:**
- Modify: `frontend/src/features/map/TripMap.tsx` (map style, layers, pointer events, and credits)
- Modify: `frontend/src/styles.css` (credit disclosure and checkpoint popup)
- Test: local Chrome at `http://localhost:5173`; no frontend test runner is configured.

**Interfaces:** `TripMapProps` and `TripMapHandle.setHeatmapFrame(fc: GeoJsonFC, visible: boolean): void` stay unchanged. Keep the existing route and checkpoint GeoJSON properties and `ROUTE_COLORS`.

- [ ] **Step 1: Reproduce the baseline.** Submit the default Chicago → St. Louis trip at desktop width. With the heatmap on, capture the corridor view, inspect checkpoints 13–14 near St. Louis, and open checkpoint 14. Baseline failures: dark tiles, weak alternate, colliding checkpoint marks, and white text on the popup close button's white background.
- [ ] **Step 2: Fix the map layers.** Remove the raster paint overrides. Below the checkpoints and above the heatmap, render unselected routes in `routes-alternate` (4 px, dash pattern `[2, 1.5]`, feature color, opacity 1), then the selected route in `routes-selected-casing` (9 px, white) and `routes-selected` (5 px, solid feature color). Filter each layer on existing `selected` values. Start with existing heatmap paint and only reduce opacity if the reference stays hard to read; leave weights and color stops unchanged.
- [ ] **Step 3: Preserve interaction while reducing checkpoint clutter.** In `TripMap`, use 5 px checkpoint dots with a 1.5 px white stroke. Keep the risk/sequence badge in an offset, dark 11 px label with a light halo, collision enabled, and a zoom-5 minimum. Query rendered checkpoints within 6 px of a map click, preferring the nearest dot if multiple match; open the existing escaped popup and return before querying route strokes. Otherwise, query the selected and alternate route layers and pass the top hit's `route_id` to `onSelectRoute`. Preserve the pointer cursor on checkpoints. Set a dark close-button foreground, visible focus outline, and room in the popup content so the close control cannot cover the heading.
- [ ] **Step 4: Keep credits compact and visible.** Replace the initially expanded MapLibre attribution widget with a native `details` disclosure in the map's legend strip, closed initially and labeled `© OpenStreetMap`. Reveal a link to `https://www.openstreetmap.org/copyright` labeled `OpenStreetMap contributors` when expanded. Keep the credits reachable at all widths; do not move or change the raster source. Leave zoom in the top-right of the canvas.
- [ ] **Step 5: Verify in Chrome and type-check.** With the heatmap on and off, inspect the daylight tiles, route hierarchy, and labels near St. Louis. Choose an alternate on a distinct segment and confirm the card and solid stroke both switch. Open checkpoint details by tapping a dot, then tab to and activate the close button. Open/close credits by keyboard, check the copyright link, and confirm the default is closed after a fresh load. Run `npm run typecheck` from `frontend`; expect exit 0.

### Task 2: Notices, map sizing, and forecast controls on phones

**Files:**
- Modify: `frontend/src/app/App.tsx` (notice location)
- Modify: `frontend/src/styles.css` (responsive results layout and control targets)
- Modify: `frontend/src/features/map/TripMap.tsx` (phone bounds padding)
- Test: local Chrome at desktop, 390 × 844, and 320 × 720. `HeatmapControls.tsx` remains unchanged.

**Interfaces:** Keep the `.dispatch-rail`, `.map-stage`, `.map-card`, and `.heatmap-dock` structure and current `HeatmapControls` props. Keep the notice live region, text, and dismiss behavior.

- [ ] **Step 1: Reproduce the phone failures.** In 390 × 844 touch emulation, submit the default example and confirm the warning overlaps the comparison, the forecast controls overlay the map near the bottom, and Play, zoom, the range, and toggle targets are under 44 px tall.
- [ ] **Step 2: Put notices in flow.** Move `.toast-stack` to the start of `.dispatch-rail`, above `RouteComparison`. Remove the fixed positioning; give it spacing below and allow warning text to wrap. Preserve `role="status"`, `aria-live="polite"`, `Dismiss notice`, and access to dismissed messages from Trip notices in the header.
- [ ] **Step 3: Make the map and controls fit.** At `max-width: 720px`, set `.map-canvas` to `height: clamp(300px, 46svh, 400px)` and unset the inherited minimum height. Set `.heatmap-dock` to static positioning immediately below the canvas, with a top divider instead of an inset border/shadow. Size Play, the slider, the toggle label, and both zoom buttons to at least 44 CSS px tall, with 44 px minimum widths for buttons. Keep the range flexible; move the time readout to a separate row at narrow widths if needed. Wrap the metrics and legend instead of allowing horizontal overflow. Set phone `fitBounds` padding to `{ top: 44, bottom: 32, left: 28, right: 60 }` to clear the zoom controls; retain the existing desktop fit and forecast dock.
- [ ] **Step 4: Verify the results flow and controls.** At 390 × 844, measure that the notice ends above the recommendation, the forecast starts at or below the canvas's bottom edge, and each target is at least 44 CSS px tall. Dismiss the notice and reopen it from Trip notices. Move the slider with touch and keyboard and verify the hour changes. Play, pause, toggle off, and toggle back on; verify the frame visibility and hour. At 320 × 720 check `document.documentElement.scrollWidth === window.innerWidth`, no clipped labels or credit link, and visible popup dismissal. At desktop width, verify the route rail and map stay side by side and the forecast dock still works.
- [ ] **Step 5: Run the frontend checks.** From `frontend`, run `npm run typecheck`, `npm run lint`, and `npm run build`. Expect exit 0 from each. Report any failing diagnostics separately from browser observations; note that Chrome emulation is not physical-device testing.
