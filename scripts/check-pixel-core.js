#!/usr/bin/env node
// Smoke-test the vendored pixel-art core of ask-pixel-art: file formats, reference-image functions, rigging, effects, scenes, and the names its docs cite.

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const SKILL_DIR = path.join(__dirname, "..", "skills", "ask-pixel-art")
const P = require(path.join(SKILL_DIR, "scripts", "pixel.js"))

const failures = []

// Record one failed expectation without stopping the remaining checks.
function expect(condition, message) {
  if (condition) {
    console.log(`OK: ${message}`)
    return
  }
  failures.push(message)
  console.error(`FAIL: ${message}`)
}

// Count the pixels of a buffer that are not fully clear.
function solidPixels(buf) {
  // Add one for every pixel with a non-zero alpha.
  return buf.px.reduce((count, color) => count + (color >>> 24 ? 1 : 0), 0)
}

// Draw something on a fresh buffer and report whether any pixel landed.
function draws(width, height, paint, offsetY = 0) {
  const buf = new P.Buf(width, height)
  buf.oy = offsetY
  paint(buf)
  return solidPixels(buf) > 0
}

// Build a red subject on a plain white background, the shape a reference image takes.
function referenceImage() {
  const buf = new P.Buf(96, 64)
  buf.clear([255, 255, 255])
  buf.blob(48, 32, 24, [190, 40, 40])
  buf.rect(30, 30, 40, 44, [120, 20, 30])
  return buf
}

// Count the image blocks of a GIF by walking its block structure.
function gifImageCount(data) {
  let pos = 13 + (data[10] & 0x80 ? 3 * (2 << (data[10] & 7)) : 0)
  let images = 0
  // Skip a chain of length-prefixed sub-blocks, including its zero terminator.
  const skipBlocks = () => {
    while (data[pos]) pos += data[pos] + 1
    pos += 1
  }
  while (pos < data.length && data[pos] !== 0x3b) {
    if (data[pos] === 0x21) {
      pos += 2
    } else if (data[pos] === 0x2c) {
      images += 1
      pos += 11
    } else {
      return -1
    }
    skipBlocks()
  }
  return images
}

// Cover PNG round trips, integer scaling and the reference-image-to-sprite chain.
function checkImages(dir) {
  const source = referenceImage()
  const file = path.join(dir, "reference.png")
  P.save(source, file)
  const loaded = P.load(file)
  // Compare the loaded pixels one by one.
  expect(loaded.w === 96 && loaded.h === 64 && loaded.px.every((color, i) => color === source.px[i]), "PNG save and load keep every pixel")

  const big = source.scaled(3)
  expect(big.w === 288 && big.h === 192, "scaled(3) triples both dimensions")

  const cut = P.trim(P.removeBg(loaded))
  expect(cut.w < 96 && solidPixels(cut) > 0, "removeBg and trim leave only the subject")
  const small = P.resize(cut, 24)
  const quantized = P.quantize(small, 6, { dither: true })
  expect(small.w === 24 && quantized.palette.length <= 6, "resize and quantize hit the requested width and palette size")
  const clean = P.smoothEdge(P.cleanup(quantized.buf, { tol: 20 }))
  expect(clean.w === 24 && clean.h === small.h && solidPixels(clean) > 0, "cleanup and smoothEdge keep the native size")
  expect(Array.isArray(P.edgeCheck(clean).nubs) && P.colorCount(clean).length > 0, "edgeCheck and colorCount report on a sprite")
  return clean
}

// Cover sheets, sprite sheets, GIF output and the two ways of posing a sprite.
function checkAnimation(sprite) {
  const sheet = P.sheet([{ buf: sprite, label: "one" }, sprite], { scale: 2 })
  expect(sheet.w > sprite.w * 4, "sheet places the items side by side")

  const rig = new P.Rig(sprite).bone("body", null, 12, sprite.h - 2, 12, 2).bone("head", "body", 12, 4, 18, 2).bind()
  // Pose the head at one angle per frame.
  const frames = [0, 0.2, 0, -0.2].map((angle) => {
    const frame = new P.Buf(40, 40)
    rig.draw(frame, 8, 8, { head: angle })
    return frame
  })
  // A posed frame must not come out empty.
  expect(frames.every((frame) => solidPixels(frame) > 0), "Rig draws every posed frame")
  const [knee] = P.ik(0, 0, 0, 10, 6, 6, 1)
  expect(Number.isFinite(knee), "ik returns a knee position")
  const rest = [[2, 12], [12, 12], [22, 12]]
  // Bend the sprite along a waving spine.
  expect(draws(40, 40, (buf) => P.bend(buf, sprite, rest, P.wave(rest, 0.25, 3, 20))), "bend and wave draw along a spine")

  const packed = P.pack(frames, { cols: 2 })
  expect(packed.frame.w === 40 && packed.frame.count === 4 && packed.w === 80 && packed.h === 80, "pack reports the frame size and layout")
  const gif = P.gif(frames, { delay: 100, scale: 2 })
  expect(gif.subarray(0, 6).toString("latin1") === "GIF89a" && gifImageCount(gif) === 4, "gif writes a GIF89a with one image per frame")
}

// Cover every effect: each one has to put pixels on a buffer.
function checkEffects() {
  // One flame frame.
  expect(draws(64, 80, (buf) => new P.Flame().draw(buf, 32, 70, 0.3)), "Flame draws")
  // One smoke frame.
  expect(draws(128, 128, (buf) => new P.Smoke().draw(buf, 64, 120, 0.3)), "Smoke draws")

  const breath = new P.Breath({ length: 80 })
  for (let i = 0; i < 60; i += 1) breath.step(true, 3)
  // The warmed-up breath cone.
  expect(draws(120, 80, (buf) => breath.draw(buf, 4, 40, -0.3, 0.3, 1)), "Breath draws")

  const fire = new P.HellFire(48, 40)
  fire.step(1, 1, 40)
  // The risen wall of fire.
  expect(draws(48, 40, (buf) => fire.draw(buf)), "HellFire draws")

  const beams = P.volley(0, 2, { w: 80, h: 60 })
  // Beams in their firing phase.
  expect(draws(80, 60, (buf) => P.beams(buf, beams, 0.8)), "volley and beams draw")
  // The eruption, with ground at y = 0.
  expect(draws(200, 120, (buf) => P.novaSmoke(buf, 100, 0.6, 0.6, { scale: 0.4 }), -100), "novaSmoke draws")
  // Every gem frame has pixels.
  expect(new P.Gem({ size: 24, ss: 1 }).frames(2).every((frame) => solidPixels(frame) > 0), "Gem renders frames")
}

// Cover the scene functions used for backgrounds and props drawn in code.
function checkScenes() {
  const cols = [[30, 40, 60], [90, 120, 150], [200, 215, 230]]
  const bark = [[60, 40, 30], [100, 70, 45]]
  const scenes = {
    // Banded sky from top to horizon.
    sky: (buf) => P.sky(buf, { cols, y1: 60 }),
    // Lit cloud bank on a flat base.
    clouds: (buf) => P.clouds(buf, { base: 40, h: 25, cols, t: 0, T: 1, amount: 2 }),
    // Rock lit from a height function.
    surface: (buf) => P.surface(buf, { height: P.rockHeight({ seed: 2 }), cols }),
    // Broadleaf tree grown from branches.
    branchTree: (buf) => P.branchTree(buf, { x: 40, base: 76, trunk: 18, width: 3, depth: 3, spread: 0.5, cols, bark }),
    // Pine tree.
    conifer: (buf) => P.conifer(buf, { x: 40, base: 76, h: 50, rx: 14, cols, bark }),
    // Blades on a flat ground line.
    grass: (buf) => P.grass(buf, { x0: 0, x1: 80, count: 60, ground: () => 70, hmin: 4, hmax: 10, cols }),
    // Water mirroring what is above it.
    reflect: (buf) => P.reflect(buf, { y0: 50, y1: 80, cols, t: 0, T: 1 }),
    // See-through spray.
    mist: (buf) => P.mist(buf, { x: 40, y: 60, w: 20, h: 20, below: 5, col: [220, 230, 240], t: 0, T: 1 }),
    // Lit body melted from an ellipse and a capsule.
    solid: (buf) => P.solid(buf, [P.ell(40, 40, 14, 10), P.cap(40, 45, 56, 66, 5, 2)], cols),
  }
  for (const [name, paint] of Object.entries(scenes)) expect(draws(80, 80, paint), `${name} draws`)
}

// Every name the reference files cite as P.<name> has to exist in the core.
function checkDocumentedNames() {
  const references = path.join(SKILL_DIR, "references")
  // Full path of one reference file.
  const files = [path.join(SKILL_DIR, "SKILL.md"), ...fs.readdirSync(references).map((name) => path.join(references, name))]
  const cited = new Set()
  for (const file of files) {
    for (const [, name] of fs.readFileSync(file, "utf8").matchAll(/\bP\.([A-Za-z]\w*)/g)) cited.add(name)
  }
  // Names the core does not export.
  const missing = [...cited].filter((name) => !(name in P)).sort()
  expect(cited.size > 0 && missing.length === 0, `every documented P.<name> exists${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`)
}

// Run all checks in a temporary folder and exit non-zero when one fails.
function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ask-pixel-core-"))
  try {
    checkAnimation(checkImages(dir))
    checkEffects()
    checkScenes()
    checkDocumentedNames()
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  if (failures.length) {
    console.error(`${failures.length} pixel core check(s) failed`)
    process.exit(1)
  }
  console.log("Pixel core checks passed")
}

main()
