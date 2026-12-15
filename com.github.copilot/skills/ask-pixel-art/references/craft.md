# Form, color and line

Read this while shading a sprite, a prop or a material.

## Ramps

- Shift hue along the ramp: darker toward blue or purple, lighter toward yellow or orange, with less saturation at both ends (`P.hueRamp`). Lightness alone looks dead.
- Use most of the ramp across an object. Check with `P.colorCount`: one color over half the object, or unused ends, means the value range is too narrow.
- Keep the light end of a mid-tone object well below white.
- Soft changes are flat bands with a dithered strip where two meet (`P.band`), never dither over a whole area. A wide flat area with a pattern reads as dotted lines.

## Flat or round

- **Round** (stone, fruit, body, barrel): one light direction across the form.
- **Flat and thin** (leaf, petal, cloth, sign, wing): no dome lighting. Tones come from markings, folds, veins, overlap and the outline.
- Flat as a whole can still have relief: a leaf rises between its veins. Build a small height field from the distance to the veins and light its slope; check that slopes facing the light came out lighter.

## Structure

- Before drawing, list what of the real structure still shows at this size (midrib and side veins, shell ridges, wing bones) and draw each item. A gradient with noise reads as a blob.
- Inner lines are one ramp step from their surroundings, one fixed color, stopping short of the edge. A main line runs its whole length and stays visible where the tone under it is dark.
- Every tone patch has a nameable reason. A patch without one is noise; removing noise must not remove the shading that explains form.

## Shape and line

- Build round shapes from round parts; a shape cut out of another leaves hard corners.
- Repeats differ a little in angle and size, stay separate at 1x, and look equal where they should (`P.partAreas`, `P.balanceParts`). Parts around a center touch only near it.
- Thin parts keep one width and are colored by their side of the curve. Wheels have thin spokes with gaps, a thin rim, and a small hub.
- Lines are pixel-perfect: diagonals corner to corner (`P.pixelPerfect`).
- Clean the silhouette before coloring (`P.smoothEdge`, or per part with `P.smoothMask`).
- Outline colors come from the subject's ramp; rim light lifts the edge facing the light (`P.rimLight`, then `P.selout`).

## Materials that must look real

- Real colors are muted: saturation about 0.2 to 0.4 for water, sand, rock and sky. With a photo, measure colors per part (`P.crop`, `P.quantize`, `P.hueRampFrom`).
- Brightness comes from surface shape: light a height field by its slope; color by depth alone makes stripes.
- Texture has a real size. Below about 2 pixels in the distance fade it to fine streaks. No random per-pixel grain.
- Build from the real structure: clouds are rising puffs on a flat base, rock is blocks split by cracks.
- Foam, spray and shallow water have see-through edges.
- A side cutaway always reads as a game; suggest a camera view when the user wants realism.

**Done when** each part reads as its real shape at 1x and every tone patch has a reason.
