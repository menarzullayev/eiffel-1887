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

## Release 1 notes (built 2026-12-11)
- A + B shipped in PR #7. Found and fixed on the way: the full-screen exhibit layer swallowed pointer events, so dragging never
  orbited the model in the intro and end views. It was there in the first published versions too.
- F: slim date slider (keys ← → step milestones) and a Build mode where vertical drags change the date, in the exhibit free view.
- G: parallax from the pointer, idle camera sway, bigger and longer-lived rivet sparks, card and caption transitions; the Motion
  button saves its choice; reduced-motion systems and lite mode switch it off. Parallax is off in the tour (prints stay registered).
- Checks: 288 passed (was 215). `perf.mjs --low`: 41.5 fps in the tour (was 44), 14.4 fps while the intro runs (was 17.3).
- Still to do: C (ride up the tower), D (walk), E (gyroscope).

## Release 2 notes (built 2026-12-11)
- MOT7-ride-auto-plus-manual (ride up: automatic trip plus manual control): the "Ride up" button starts a 28 s climb along the
  outside of the tower with soft stops at the three levels, one turn around it, and a look out over the city at the top.
  Pause/Play, a height slider (metres), vertical drag, Up/Down keys and Esc work; with motion off or reduced-motion it starts paused.
- Found on the way: the pan limit moved the camera 760 m away during the top view (fixed: no clamping while riding), and the
  build bar and level chips stayed visible during the ride (fixed: the ride is not a free view).
- Checks: 302 passed. Still to do: D (walk) and E (gyroscope).

## Release 3 notes (built 2026-12-11)
- D (walk): the "Walk" button puts the camera on the ground (eye 1.7 m) south of the tower. W A S D or arrows move (6 m/s, Shift 12),
  dragging looks around, Esc leaves. The four leg footprints are solid (plus 2 m); the area is limited to the Champ-de-Mars.
  On touch screens a thumb stick moves and dragging the screen looks.
- E (gyroscope): on touch screens a "Look with phone" button feeds the phone's rotation into yaw and pitch (changes of the sensor angles
  are added, so dragging and the sensor work together; the first reading is the baseline). iOS asks for permission first. If no readings
  arrive within 1.5 s the button turns itself off and says so. Portrait phones held upright are the case this was built for.
- Not tested on a real phone or a real sensor: the checks send synthetic `deviceorientation` events.
- Checks: 328 passed. Test helper lesson: after `tap()` the click can land later, so wait for the state you expect.
