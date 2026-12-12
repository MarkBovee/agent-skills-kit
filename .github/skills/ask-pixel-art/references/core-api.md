# Pixel core API

`scripts/pixel.js` next to this skill: PNG and GIF, reference-image tools, rigging, effects and scenes, with no dependencies. It is a third-party file (see `scripts/LICENSE`); do not edit it.

## Contents

- Loading
- Colors
- Buffers
- Files and images
- Reference images
- Edges and checks
- Sheets, text and sprite sheets
- Rigging and long bodies
- Effects
- Scenes and loops
- Limits

## Loading

- Node: `const P = require("<this skill's folder>/scripts/pixel.js")`. Take the folder from the path of the `SKILL.md` you loaded, never from the workspace.
- Browser: a script tag gives the global `P`; draw with `P.blit(buf, ctx, x, y)`. Drawing only: PNG reading and writing need Node.
- Source that you deliver, or that runs inside the user's app, gets its own copy: copy the three files (`pixel.js`, `LICENSE`, `package.json`) into a folder of their own, such as `pixel-core/`, not into an existing `scripts/` folder. When you inline the core into one HTML page or bundle, keep the license text in a comment.

## Colors

A color is `[r, g, b]` or a packed number.

- `P.rgb`, `P.col` pack; `P.unpack` returns the triple. `P.mix(a, b, u)` and `P.ramp(cols, u)` take triples only.
- `P.palette(cols, n)`, `P.hueRamp(n, { hue, shift, sat, satDrop, light })`, `P.hueRampFrom(colors, n)` return **packed** colors. Pass them through `P.unpack` before a function that mixes colors (effects, clouds, reflect, mist, haze).
- `P.hsl(h, s, l)`, `P.toHsl(color)`.
- `P.ditherIndex(v, n, x, y, width)` and `P.band(v, n, x, y, strip)` turn a value from 0 to 1 into a ramp step; `band` mixes only a thin strip between two flat bands.
- `P.noise`, `P.fbm`, `P.loopNoise(x, y, t, T, speed)`, `P.rng(seed)`, `P.hash`, `P.ease` (`io`, `out`, `in`, `sine`, `quad`), `P.clamp`, `P.lerp`.

## Buffers

`new P.Buf(w, h)`; `ox` and `oy` shift the world, and drawing methods take world coordinates.

`clear`, `get`, `pset`, `rect(x0, y0, x1, y1, c)` (end exclusive), `line`, `poly(points, c)`, `blob(cx, cy, r, c, density, edge)`, `ring`, `sprite(src, x, y, flip)`, `field(fn, packedPalette)`, `dither`, `scaled(n)` (whole `n`).

## Files and images

- `P.load(png)`, `P.save(buf, png)`; `P.png(buf)` and `P.unpng(data)` work on bytes.
- `P.gif(frames, { delay, scale, loop })` returns the bytes; write them with `fs`. `delay` is in milliseconds, one number or a list.
- `P.crop(buf, x, y, w, h)`, `P.bounds`, `P.trim(buf, pad)`.

## Reference images

- `P.removeBg(buf, { tol, color, seeds, flood, erode })`: fills the background inward from the edges. `flood: false` also clears background color inside the subject.
- `P.erode(buf, n)`.
- `P.resize(buf, w, h, { mode })`: averages; `mode: true` keeps the most common color per cell. Leave `h` out to keep the aspect.
- `P.quantize(buf, n, { palette, dither })` returns `{ buf, palette }`.
- `P.cleanup(buf, { tol, keepLone })` removes stray pixels; use `tol: 20` or lower after dithering.

## Edges and checks

- `P.smoothEdge(buf)`, `P.smoothMask(mask, w, h)`, `P.pixelPerfect(mask, w, h)`.
- `P.outline(buf, color)`, `P.selout(buf, lit, shade, { dir })`, `P.rimLight(buf, ramp, { dir, steps })`. Rim light first, then selout.
- `P.edgeCheck(buf)` returns `{ nubs, strips, holes }`.
- `P.colorCount(buf)` returns colors with `n` and `share`.
- `P.partAreas(masks)`, `P.balanceParts(makeMasks, count, { want })`.

## Sheets, text and sprite sheets

- `P.sheet(items, { cols, scale, fit, gap })`: preview sheet with labels; an item is a buffer or `{ buf, label, scale }`.
- `P.pack(frames, { cols, pad })`: the game's sprite sheet; `result.frame` holds `w`, `h`, `cols`, `rows`, `count`.
- `P.text(buf, x, y, string, color, scale)`, `P.textWidth`: letters, digits and `- . : / + ( ) #`.
- `P.ruler(sprite, scale, { step })`: enlarged sprite with a numbered grid.

## Rigging and long bodies

- `new P.Rig(sprite)` with `.bone(name, parent, x, y, endX, endY, z)`, `.bind({ joint, paint })`, `.draw(buf, x, y, pose, { flip })`, `.drawBones(buf, x, y, pose, { scale })`, `.ownerMap()`, `.legend()`. A pose maps a bone to an angle in radians or `{ a, dx, dy }`.
- `P.bend(buf, sprite, restPoints, posePoints)`, `P.wave(points, t, amplitude, length, { from })`.
- `P.ik(hipX, hipY, footX, footY, upper, lower, dir)` returns the knee.

## Effects

- `P.volley(start, count, options)` and `P.beams(buf, list, t, cols)`.
- `P.novaSmoke(buf, x, sinceEruption, t, { front, fade, cols, scale })`; ground is y = 0. `cols` is an object with color lists `smoke`, `ring`, `core`, `puff`, `spark`, `gather` (default `P.SMOKE_GREEN`), not one list.
- `new P.Breath({ length, cols })`: `step(on, steps)`, `draw(buf, x, y, angleA, angleB, t, open, floor)`.
- `new P.HellFire(w, h, { cols })`: `step(power, cool, steps)`, `draw(buf, x, ground)`.
- `new P.Flame(options)`, `new P.Smoke(options)`: `draw(buf, x, ground, t)`. Both extend `P.Flow` (`value(dx, h)`, `profile(h)`).

## Scenes and loops

- `height`, `mask` and `shade` for `surface` and `ground` for `grass` are functions of the position.
- `P.sky(buf, { cols, y0, y1 })`, `P.clouds(buf, { base, h, cols, t, T, amount })`.
- `P.rockHeight(options)`, `P.surface(buf, { height, cols, moss, shade, mask, light })`.
- `P.branchTree(buf, { x, base, trunk, width, depth, spread, cols, bark })`, `P.conifer(buf, { x, base, h, rx, cols, bark })`, `P.tree(buf, { x, base, h, rx, ry, cols, bark })`, `P.foliage(buf, clumps, { cols })`, `P.limb(buf, x0, y0, x1, y1, width0, width1, packedCols)`.
- `P.grass(buf, { x0, x1, count, ground, hmin, hmax, cols })`.
- `P.reflect(buf, { y0, y1, cols, t, T })`, `P.mist(buf, { x, y, w, h, below, col, t, T })`.
- `P.solid(buf, shapes, cols)` with `P.cap(ax, ay, bx, by, ra, rb)` and `P.ell(x, y, rx, ry, rot)`.
- `new P.Gem({ size, cols })`: `render(angle)`, `frames(n)`.
- `P.WBuf` (wraps left to right), `P.tile(fn, period)`, `P.wrapBlit(dst, layer, shift)`, `P.blitScaled(dstPixels, width, height, layer, shift, S, y0, y1)` (the first argument is a pixel array such as `buf.px`; a `Buf` draws nothing), `P.leafFlicker(still, moved, frames)`.

## Limits

- Input images are non-interlaced PNG. Convert JPG or WebP with a tool already on the machine; otherwise ask for a PNG.
- `Flame`, `Smoke`, `Breath` and `HellFire` keep state and do not loop by themselves. For a seamless loop build the effect on `P.loopNoise`, or cross-fade the last frames into the first and check the seam.
- `rimLight` only lifts pixels whose color is exactly in the ramp you pass.
- `erode`, `resize`, `crop`, `removeBg`, `quantize`, `cleanup`, `outline`, `selout` and `rimLight` do not keep `ox`/`oy`; `outline` and `selout` grow the buffer by 2 pixels and shift the sprite by 1.
- The file is CommonJS; keep its `package.json` next to any copy.

**Done when** the calls you use are ones listed here and their output was looked at.
