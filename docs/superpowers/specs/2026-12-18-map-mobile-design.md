# Map and mobile usability

## Goal

Make the weather-aware route map easy to read in daylight and easy to use on a phone. On the Chicago → St. Louis example, the selected route should be obvious, alternates should not disappear into the weather overlay, and nearby checkpoints should not bury the route or each other. Notices must not cover the recommendation.

## Approach

Keep the existing OpenStreetMap raster source and restore its daylight rendering inside the dark app. Use a solid, outlined selected route and dashed alternates so color is not the only cue. Draw smaller risk dots, place labels next to the dots, and let MapLibre hide colliding labels. Tapping a dot still opens the same checkpoint details, with a visible close button.

On phones, keep the comparison first and put notices above it in normal page flow. Use a shorter map with the forecast controls immediately below it, not floating over the route. Enlarge mobile controls and keep OpenStreetMap credited in a compact, expandable disclosure. On larger screens, retain the side-by-side comparison and map.

Keeping the darkened tiles and only boosting overlay colors would leave place labels hard to read. Switching basemap providers or moving the map ahead of the comparison would be broader changes than needed.

## Constraints

- Keep the current tile provider, backend, weather and risk rules, dark app shell, and route comparison layout.
- Preserve route selection, checkpoint details, dismissible notices, the forecast slider, play/pause, and the heatmap toggle.
- Add no frontend dependencies. Verify in Chrome at desktop width and at a 390 × 844 touch viewport; check a 320 px phone width for overflow.
