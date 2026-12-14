# From a reference image to a sprite

Read this when the user gives an image to turn into pixels. A complex subject comes out far better this way than drawn from memory.

## Before the first step

- Use the user's own image, or one whose license allows it (public domain, CC0, CC BY). Someone else's artwork in a published or sold result: say once that permission is needed, or offer to use it only for pose and color.
- A photo of a material or scene (water, rock, sky) is for comparing and measuring colors (`P.hueRampFrom`), not for turning into pixels. An effect is never made from a photo or video.
- Look in the preview folder for an earlier version of the same subject; match an approved one and put it on the sheet.

## One step at a time

After each step, put the result next to the reference with `P.sheet`, look at it, and show the user. Go on when it is right. When the user asked for everything in one go, or nobody can answer, run all steps and show one sheet with every step.

1. **Cut out.** Skip when the background is already clear. `P.removeBg` for a plain background; `erode: 1` or `2` when a ring remains. A busy background needs a cut-out from the user or a removal tool that is already installed. Then `P.trim`.
2. **Turn into pixels** at the chosen native size: `P.resize`, `P.quantize` with `dither: true`, `P.cleanup` with `tol: 20`, `P.smoothEdge`. Eyes and other small features turning gray: quantize at full size first, then resize with `mode: true`.
3. **Fix by hand** at native size what the features list from the brief misses. A reduced image is a starting point, not finished art.
4. **Outline** only when the shape needs it: show none, `P.selout`, and `P.rimLight` then `P.selout`, with colors from the sprite's own ramp.
5. **Move it** when asked: read `animation.md`.
6. **Place it** in the scene next to everything it will stand beside.

## Several source images

Put the parts together and give them bones at full size, then turn each frame into pixels. Quantize the first frame, pass its `palette` to every later frame, and resize with `mode: true`, so colors do not flicker.

## Save for the game

Preview first (frame sheet and GIF). After approval, draw every frame into buffers of one size and save `P.pack(frames)`; report frame size, count, columns and delay.

**Done when** every step's result was looked at beside the reference, the listed features read at 1x, and the source image's license position was stated if it was not the user's own.
