# 2.5D projection and materials

Read this only for `scene-2.5d`. Keep the native resolution and every shared rendering rule in `SKILL.md`.

## Contents

- Scene geometry
- Camera choices
- Volumetric rendering
- Material recipes
- Architectural cutaways
- 2.5D inspection

## Scene geometry

Represent each object with a small, explicit shape definition: name, dimensions, position, rotation, material, cutaway or visible state, and any joints or openings. Example:

```json
{
  "name": "workbench",
  "position": [2.0, 0.0, 0.0],
  "size": [3.0, 0.8, 1.2],
  "material": "wood",
  "top": "visible",
  "contact": "floor"
}
```

Use one unit system per scene. Store floor levels, wall thickness, window recesses and furniture contacts before choosing a camera. The renderer consumes this geometry; do not repeat architecture independently in desktop and mobile drawing code.

## Camera choices

- **Isometric:** equal scale on the two ground axes and a fixed top, front or side relationship. Good for premium management scenes and compact architecture. State the axis directions and pixel scale.
- **Orthographic 2.5D:** no perspective convergence. Good for technical cutaways, exact overlap and matching mobile/desktop geometry.
- **Controlled perspective:** one or two vanishing points, but preserve consistent horizon, lens scale and verticals. Good for stronger depth or a single-room viewpoint.

Record camera angle, logical pixel scale and cutaway list. Project every vertex only after the native grid is known. Use whole pixel coordinates for final points and masks. For integer native resolution, choose one logical-pixel scale and do not mix scales for objects or textures.

For one-point perspective, put the shared vanishing point on the horizon. Edges parallel to the camera's depth axis, including aligned roofs, paving and props, point toward it; edges parallel to the picture plane remain horizontal or vertical. Rotated objects may need their own direction's vanishing point on the same horizon. The horizon determines which tops or undersides are visible. Overlay construction lines through representative edges at an enlarged scale and fix geometry, not the guide; use the reference's projection instead when it is different.

## Volumetric rendering

Draw in four passes:

1. Resolve projected face visibility and sort receiving surfaces and volumes by depth.
2. Paint floor, walls and fixed architecture, then large furniture and equipment.
3. Shade each face with a directional ramp: key, middle, ambient and occlusion bands. Add cast shadows on receiving faces.
4. Add crisp native-pixel details, emitters and reflection clusters.

Use contact shadows as 1 to 3 darker bands under thin feet and against adjoining planes. Cast shadows continue away from the key and stop on the receiving geometry. Round objects use a stepped fan or clustered ramp, not a smooth radial gradient. Cuboids use distinct face ramps and face-dependent texture. Thin objects retain a visible dark edge and a thin lit edge.

Ambient occlusion belongs where faces, feet and joints meet. Windows and emissive objects can project a short stepped pool onto opposite surfaces. Pixel reflections use short, repeated highlights aligned to the material, not smooth alpha blending.

## Material recipes

| Material | Ramp behavior | Texture and reflection |
| --- | --- | --- |
| Wood | Warm light end, amber midtones, red-brown shadow | 1 to 2 px grain runs following the surface; knots and joints are sparse |
| Brick | Mottled red/brown ramp with cool mortar | Repeating courses with irregular one-pixel offsets; mortar stays lower contrast |
| Concrete | Neutral 4 to 6 color ramp | Small aggregate dots and slab seams; avoid noisy every-pixel grain |
| Metal | Wide value span, cool shadow, 1 px hard highlights | Brushed lines on large faces; edge reflections and stepped specular clusters |
| Glass | Dark base, cyan or neutral highlights | 1 to 2 px edge and reflection slashes; tinted interior remains visible |
| Fabric | Muted base ramp with curved fold bands | Weave or small stitch pattern aligned to the fold; no high-frequency stipple |
| Plastic | Saturated or neutral base, strong specular light | Broad stepped highlight and darker rim; reflections stay face-local |
| Ceramic | Smooth ramp broken into hard bands | Glaze rim or highlight; painted features stay crisp and geometrically aligned |
| Water | Cool ramp with moving stepped bands | 1 to 3 px highlights, wave clusters and reflected light bars |
| Vegetation | Leaf color ramp with shadow clusters | Repeated clumps with distinct silhouettes and one-pixel stems; avoid generic noise |
| Emissive | Saturated core, narrow stepped tint falloff | Core 1 to 2 px, 2 to 4 stepped glow bands; never blur beyond native grid |

For a material used in several places, reuse the same named ramp and pattern orientation. For weakly lit surfaces, use shadow steps rather than merely adding the scene tint over every pixel.

Build visible roof tiles, brick courses and paving from recognizable material units, not random squares. Align their joints and shading with the supporting plane and camera; let projected course spacing change with depth where perspective makes it visible. Keep texture subordinate to the form at native size.

## Architectural cutaways

For each level, define slab, floor, ceiling, walls, openings and cut surfaces. Separate exterior shell, room dividers, furniture and technical installations. A cutaway can remove the nearest roof or wall, but the removed surface must not alter a room's world dimensions.

Support:

- multiple floors and floor heights
- roof and attic framing
- basement walls, slab and cutaway soil edge
- garage as a separate volume or section
- interior rooms, doors, windows and furniture
- pipes, ducts, panels and equipment with clear thickness
- exterior planting, paving and retaining forms

On a cutaway, keep interior and exterior light different only if the source direction permits it. Window recesses show an inner wall edge, sill and opening depth. Furniture sits on or within a floor plane and has a contact shadow.

## 2.5D inspection

Check the native source and an integer nearest-neighbor enlargement. Verify face relationships, overlap, cast shadow direction, contact, material size and stepped color ramps. A 2.5D scene has failed if a cuboid's faces look identical, a round object looks flat, a shadow points inconsistently or a cutaway exposes disconnected rooms.
