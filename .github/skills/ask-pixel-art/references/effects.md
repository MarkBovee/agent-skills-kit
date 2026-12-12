# Effects

Read this for fire, smoke, steam, water spray, magic, explosions and beams. Effects are built in code frame by frame, never reduced from a photo or video.

## Start from the core

`P.Flame`, `P.Smoke`, `P.Breath` (fire from a mouth), `P.HellFire` (a wall of fire), `P.novaSmoke` (a large smoke explosion), `P.volley` with `P.beams`, and `P.Flow` for a new one. Keep the method; change colors, size and timing to fit. Their default colors only exist so they run: pass the colors the request asks for, and ask when it names none. Read their limits in `core-api.md` before promising a loop.

## The recipe for a new effect

- Give each pixel a value: heat, density or brightness, from noise that moves over time.
- Color it with a dark-to-bright ramp in flat bands, dithering only where two bands meet; white only for the hottest part.
- Add a few sparks or particles that fly out and fade. They are not the effect.
- Explosions gather first, then flash, shock rings, and smoke that rises and thins. Beams show thin warning lines before the beam.

## When it has to look real

1. Say how the real thing moves before writing code: fire narrows and tears into tongues, smoke widens, curls and thins, a blast pushes out from a center.
2. No per-pixel simulation such as the Doom fire grid: it looks grainy instead of one body. Build the value from a shape (wide base, narrow top for a flame) plus noise moving the way the material moves, growing toward the free end, and draw only above a cut.
3. Keep the brightest part small and at the source; edges and tips take the darkest color.
4. Smoke, steam and fog are see-through (`alpha` on `P.Flow`), leave the source as a thin stream and fade out in a few faint steps.
5. Change one number at a time and compare on a sheet with the version before.

Show one short preview GIF and frame sheet; make sprite sheets after the user likes it.

**Done when** frames were looked at on a sheet, nothing vanishes in one frame, and the speed was checked as in `animation.md`.
