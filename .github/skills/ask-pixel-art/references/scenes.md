# Scenes and depth

Read this for a scene, a background, weather, or anything with more than one subject.

## Contents

- 2.5D scene geometry
- Plan the planes
- Color by distance
- Ground every object
- Vegetation
- Sky, water, and weather
- Objects that carry information
- Scenes with the core
- Scene check

## 2.5D scene geometry

Keep separate:

- a scene geometry definition with named objects, world positions, sizes and materials
- a camera definition with projection, angle, scale and cutaway decisions
- a pixel renderer with depth ordering, face ramps, textures and shadows

Use the same geometry for desktop and mobile. Define each room or object once; create separate camera compositions for each view. Desktop shows the whole building and exterior. Mobile can prioritize the main building and important rooms, but must not change room sizes, placement or object relationships.

For isometric work, use a fixed basis and project all vertices consistently. Orthographic 2.5D is preferable when exact relationships or architectural dimensions matter more than cinematic perspective. Controlled perspective may use converging vertical or horizontal axes, but the horizon and vanishing points must remain consistent.

Draw faces in back-to-front order or use a depth buffer from native-pixel geometry. Every volume needs visible contact, an outside or inner wall surface, and enough thickness to distinguish it from a decal. Deliberately hide or cut away a roof or wall rather than letting one volume appear through another.

Use cast shadows and ambient occlusion to explain volume. Shadows do not have to be physically ray-traced: construct stepped projections that agree with the key-light direction and a receiving surface. Internal smooth shading calculations must be quantized before the native frame is drawn.

## Plan the planes

1. List the planes from far to near before drawing: sky, sky bodies, clouds, far relief, forest mass, middle ground, the main row, the subject, near ground, effects in front.
2. Give every object one plane and one foot position (the y where it meets that plane). Draw planes back to front and, within a plane, objects by foot position, lowest last.
3. An object never appears through an object in front of it. Where two overlap by accident (a mast through a tree), move one or change its plane.
4. Keep moving layers as separate images so weather can pass between them.

**Done when** each object has a plane and a foot position, and the drawing order follows them.

## Color by distance

- Nearest plane: warmest, most saturated, strongest contrast, individual blades and leaves.
- Each plane back: mix further toward the sky color near the horizon, with less contrast and less detail. Starting points: near 5%, hill 20%, forest 35% to 50%, mountains 70%.
- In daylight the far planes turn lighter and bluer. Mixing toward a yellow or pink horizon turns mountains muddy; mix toward the sky above the horizon instead.
- Detail fades in steps: blades near, one or two pixel marks on the next plane, a jagged treeline after that, flat bands with one haze strip at the foot of the mountains.
- Keep the area behind text and behind the subject quiet.

**Done when** a grayscale or squinted view separates the planes.

## Ground every object

- The foot of every object is covered by something in the plane in front of it: grass tips, a hedge, rubble, snow. A tree shown with its whole trunk on a slope floats.
- Posts and masts get footings at the height of the ground at their own x, with grass over the edge.
- Wheels, pots, and furniture get a contact shadow on the surface they stand on.
- Compute the height from the same function that draws the ground. A constant floats as soon as the ground changes.

**Done when** no object has sky or bare slope visible directly under its foot.

## Vegetation

- Far trees are one mass with a jagged top edge, never separate trees.
- A conifer is built from the lowest tier to the highest, so each tier overlaps and shades the one below. Tiers have ragged lower edges, light on the lit side, and a cooler dark color in shadow.
- Broad trees and bushes are clusters of round clumps, lit per clump, with one shared dark foot.
- Vary height, spacing, and kind, and let neighbors overlap. Equal trees at equal distances read as stamps.
- Foliage is solid clusters with a shaped, toothed edge. One-pixel needles or lines against the sky turn into noise.
- A near conifer is built from its parts: a trunk, branches in irregular whorls (back ones first), each a frond that sags toward its tip, toned by facing (lit side, dark side, back darker), with a two-step shadow on what lies below it. Let lit branches cross the trunk line, or a straight seam runs down the middle.
- Grass: short and dense at the far edge, longer and sparser toward the viewer. Blades break the edge of the plane, so it never ends in a ruled line.

**Done when** no two neighbors are identical and no plane edge is perfectly straight unless it is built.

## Sky, water, and weather

- Sky: flat bands with a thin dithered strip between them. Clouds have a flat foot, rounded tops, and light on the sun side; near clouds have more contrast than far ones.
- A cloud has two or three lobes of clearly different sizes and heights over a base of small puffs, never a row of equal balls. Light it in bands from the outside in (top light, lit cap, body, a dark foot whose edge arches up under each front lobe); do not outline every circle, or it reads as bubble wrap. Give each cloud its own build and size.
- Mountains: one jagged silhouette for the range, then faces from a height per pixel (slopes toward the light lit, away from it in shadow, a crest takes the highlight). Drawn ridge lines cross and read as a wireframe. Snow lies in large flat areas on the lit faces and runs down gullies in tongues, never along one horizontal line.
- Sun and moon follow the time the scene shows. Cloud cover hides them; storms remove them.
- Rain, snow, and hail fall at two or three depths, in front of and behind the subject, and never inside it. They end on the surface they hit: splashes, bounces, settled snow.
- Weather changes the surfaces too: snow on roofs, branches, and vehicles at about a third of the visible area, ice on edges, puddles on flat ground.
- Fog lies low in see-through bands behind the subject, thicker with distance.
- A repeating checker or dot pattern meant as light on the ground reads as an error. Use a smooth tint or leave it out.

**Done when** each weather type is recognizable in a still frame without its label.

## Objects that carry information

- A state shown in the art (charge level, flow direction, plugged in, spinning) comes from the data, and the same state is available as text.
- Cables and hoses pass in front of the object they connect to and end on their socket.
- Labels sit on their own plate above the art, so contrast holds in every weather and theme.

## Scenes with the core

With `scripts/pixel.js` (see `core-api.md`):

- Rock, earth, and wood: `P.surface` with a height function such as `P.rockHeight`, never a flat color with noise.
- Trees: grow them with `P.branchTree` and `P.conifer`, mixed in kind and size and overlapping, never round blobs. Far layers take `haze`.
- Water mirrors what is above it (`P.reflect`); mist and spray are see-through (`P.mist`).
- Animal and human bodies: `P.solid` over `P.cap` and `P.ell`, legs with `P.ik`. Gems and glass: `P.Gem`, keeping the bright parts small.
- One light direction for the whole scene, top left unless the user says otherwise.
- Look at how fast the real thing moves before writing code; too fast is the common mistake. A cart rolls at walking speed, water drifts, leaves barely move.
- Camera sideways: near layers move faster than far ones and the sky stays still. When the user asks for a smooth camera, a separate delivery variant may build the frame 4 times larger and shift whole layers with `P.blitScaled`; objects keep their own pixel grid, and the native frames stay the artwork.
- Long loops: render an MP4 when a video tool is already available, and keep the GIF smaller; report its size.

## Scene check

Judge a new element alone first, enlarged 4 to 9 times; if it reads as geometry rather than the thing, go back to how artists build it.

Enlarge each corner of the scene in at least two states and ask:

1. Does anything float, or stand on sky?
2. Does anything show through something in front of it?
3. Is any part cut off, or sticking into a wall?
4. Does the far plane look further away than the near one?
5. Is there a pattern or a hard line that nothing in the scene explains?

**Done when** every corner was enlarged and all five answers are right.
