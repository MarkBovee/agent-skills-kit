# Rigging, motion and loops

Read this when something moves: a character, a creature, a long body, a loop.

## Bones

1. **Read the joints off the image**, do not guess: `P.ruler(sprite, 6, { step: 8 })` numbers the grid, and `rig.drawBones` at the same scale lands on it.
2. Add parents before children, then `bind`. Show `rig.ownerMap()` with `rig.legend()` and fix wrongly assigned areas with `paint` polygons before animating.
3. Turning a sprite under about 64 px, or turning parts far, breaks lines: rig the clean full-size image, reduce each frame to the native size, and clean each reduced frame there.

Long bodies (snake, tail, dragon, tentacle) use `P.bend` along a spine, with `P.wave` for the moving pose. Legs use `P.ik` for the knee.

## Gait from the real thing

For an animal without a reference for its motion, look up in text how it walks: footfall order, how long a foot stays down, which joints bend and when. A horse walk has four beats (left hind, left front, right hind, right front) with each foot down about 60% of the cycle; a trot moves diagonal pairs together with about 40%. A planted foot moves with the ground, or it slides. Pick the gait from the speed: a trot at walking speed looks like slow motion.

## Speed and physics

Guessed motion is first too fast and, once slowed, too still.

1. Fix the units: meters per pixel and seconds per frame. Write them down.
2. Take the law or measured value: falling `y = g t^2 / 2` (rain about 9 m/s, snow about 1 m/s), deep-water waves `w = sqrt(g k)`, smoke rising 1 to 3 m/s and slowing, grass and branches one sway in 1 to 3 seconds.
3. Convert: speed x seconds per frame / meters per pixel. In a loop round to whole cycles and check the speed stayed close.
4. Where one phase hands over to the next (jump to landing, breaking wave to foam), the speeds match at the hand-over. Thrown things start fast and stop at the top; falling things start slow.
5. Real surfaces move as several parts at their own speeds; one noise pattern sliding one way reads as a moving picture.

## Loops

- Ease with `P.ease` instead of moving at one speed.
- Everything returns to its start: noise through `P.loopNoise`, a scrolling layer as a `P.WBuf` that moves exactly one period per loop, sway and wheel spokes in whole numbers per loop.
- Small motion stays small: leaves flicker at the crown edge (`P.leafFlicker`), grass by a pixel or two.
- One thing drawn by two pieces of code (a crest that becomes foam, the last frame that becomes the first) uses the same seed, size, and colors at the hand-over.
- Add an outline to the finished frames, after the bones.

## Check

A GIF shows only its first frame to you. Look at a numbered sheet of the frames, four consecutive ones side by side, and the last frame next to the first. Then count changed pixels per region between frames: a calm area above about 20% per frame moves too fast, and one large jump means something pops.

**Done when** the frame sheet and the seam were looked at, the changed-pixel numbers are reported, and the user got a GIF from `P.gif`.
