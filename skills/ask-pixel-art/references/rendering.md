# Render techniques for a scene

Read this to give a scene richer light, weather or surfaces, or to paint many repeated units. Each technique from 3D rendering has a pixel form that needs only a 2D canvas or a pixel buffer. Calm beats busy: each one supports the picture and none becomes the subject.

## Contents

- Rules for all of them
- Bloom
- Color grade
- Planar reflections
- Material response
- Light in the air
- Repeated units
- Cost and proof

## Rules for all of them

1. List every asset first, people, animals and loose props included, in a table with one column per technique. Mark each cell done, to do, or does not apply with the reason. An asset without the shared treatment looks pasted in.
2. Put each technique in one shared module. An object supplies its data (where its flame is, what it is made of); it never paints the effect into its own art.
3. Quantize the strength into flat bands on the native grid, with a checker only at a band's edge. No blur filter, no smooth gradient, no second pixel size.
4. Add one technique at a time and compare with the version before in every light state.

## Bloom

- The halo in the air around a source, separate from the light it throws on surfaces. Paint one small stepped sprite per shape and strength, keep it, and lay it over the picture with the `screen` blend mode, so it lifts dark surroundings and hardly shows on bright ones. Plain addition (`lighter`) lifts bright surfaces just as much and clips them.
- Let it fall off quickly, scale it with the lamp's brightness, and widen it a little in fog, rain and snow.
- State LEDs of 1 to 2 px and live text get no wide halo; they must stay crisp. A lamp that is off has none.

## Color grade

- One flat color and one blend mode per hour and weather, laid once over the finished frame: `color-dodge` for sun, dusk and moon (lifts the lit parts, keeps black), `multiply` for a heavy sky, a thin `source-over` for damp air and fog.
- A flat grade changes equal colors equally, so it adds no colors and no soft edges.
- Keep numbers and labels outside the graded picture and check them in the light and the dark theme.

## Planar reflections

- For a level camera, what stands `n` rows above its foot shows `n` rows below it, in the same columns. Read the finished pixels of the layer that holds the objects, not a second drawing, so a lamp that turns on is in it at once.
- The surface decides how clear the image is: rough wet stone smears it downward, water breaks it sideways. Let it fade in two to four flat bands.
- Only smooth or wet surfaces that are level mirror this way. Grass, matt wood and dry stone do not. Upright window glass does not either: give it a few flat steps of sky color instead.

## Material response

- Three numbers per material are enough: how far a highlight spreads (rough), how much sky or light it mirrors (shine), and how much darker it turns when wet (soak). Brick and bare wood soak and barely shine; lacquer and glaze shine and soak almost nothing.
- Wet: darken the whole ramp by the soak and move its lit steps toward the sky color. Snow: a ramp of its own on what faces up, taken from the hour's palette.
- Give people and animals the same: a rim toward the sun, moon or nearest lamp, shade on the far side, damp in rain, snow on the top edges, a contact shadow.

## Light in the air

- A lamp with a direction lights a cone of air, clearest along its axis and gone at its edge and end, stronger in fog, rain and snow. Low sun or moonlight falls through tall crowns in a few slanted shafts of unequal width; there are none at noon or under a closed sky. The sun's disc glows but throws no streaks.
- Add the light's color; do not cover what is behind it.
- Fog is a few separate banks of different size, height and speed at different depths, some behind the subject and one thin one in front. Level stripes across the whole picture read as an error.

## Repeated units

- Bricks, tiles, planks, leaf clusters and terrain noise come from one seeded generator that answers which unit a pixel belongs to. Work out a unit once and remember it; do not recompute it for each of its pixels.
- Vary length, tone and place per unit from the seed, so nothing lines up and each redraw is identical.
- Leave small hand-drawn groups alone; a dozen stones drawn once gain nothing.

## Cost and proof

- Paint whatever stands still onto cached layers. Only the grade, the halos and moving fog should cost time in each frame, and moving fog is a kept strip that slides.
- Measure first paint and time per frame before and after, in clear weather, rain and fog, at the width the target device really renders. Say when no real device was measured.
- When a refactor should not change the picture, compare the output byte for byte with fixed seeds. Do not use a scene with unseeded particles for that.

**Done when** every asset has a mark per technique, day, dusk, night, rain, snow and fog were each looked at enlarged, live text is readable in both themes, and the cost before and after is reported.
