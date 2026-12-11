# Free movement and motion decisions (2026-12-11)

Owner decisions from the interactive discussion. Nothing is built yet. Each item is closed; changes need a new superseding record.

| Item | Decision |
|---|---|
| MOT1-scope-all-free-movement | All free-movement ideas are in scope: A free pan and lift in the exhibit view, B fly to a level label, C ride up the tower along the lift rails, D walk through the scene (WASD, joystick on phones), E phone gyroscope look-around. |
| MOT2-three-releases | Three releases, each with its own checks and publish: 1) A + B + F + G, 2) C, 3) D + E. |
| MOT3-build-slider-and-mode | F ("build and unbuild the tower"): a slim date slider in free view (keys ← → too) AND a "Build" mode where dragging changes the date instead of the camera. |
| MOT4-rich-motion | G is rich motion: parallax, idle camera sway, stronger rivet sparks, plus card transitions and counters. |
| MOT5-motion-control | Motion fits itself automatically (reduced-motion and lite mode switch it off or lighten it) and a "Motion" button (full / reduced) is saved in `localStorage`. |
| MOT6-walk-gyro-unconditional | D and E are built in full, with no go/no-go gate. Risk noted: the model is schematic and looks weak from the ground; low-end phones may drop under 30 fps. |

## Carry-over constraints
- All checks (`node tools/check.mjs`) stay green; every new control gets a check and a negative case where it validates input.
- Everything animated respects `prefers-reduced-motion`; lite mode keeps working.
- Not decided: sound, WebXR/AR, before/after "curtain" slider (deferred).
