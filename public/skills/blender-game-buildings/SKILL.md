---
name: blender-game-buildings
description: Make game buildings and good-looking interiors in Blender, including fake interiors (interior mapping) for windows in city scenes. Use when asked to model a building, room, house, shop, street or city for a game, to furnish or light an interior, or to make windows show rooms cheaply.
---

# Game buildings and interiors in Blender

## 1. Ask or decide first
- **Engine** (three.js, Unity, Unreal, Godot), **camera distance**, **target device**.
- **Each room is one of two kinds.** The player walks in: model it for real (section 3). Seen only from outside: fake interior (section 4). Never model hundreds of rooms nobody can enter.
- **One art style** (realistic, stylised, low-poly) and one palette for the whole project. Write it down and keep to it.

## 2. Tools and assets
- Drive Blender through the Blender MCP: `get_addon_status`, then `get_scene_info`, then `execute_blender_code`; check work with `look`.
- Before modelling a prop, search for one (`search_assets`: Poly Haven, Poly Pizza, Sketchfab). Record the source and licence of every asset in `ASSETS.md`. Use nothing with an unknown licence.
- Building shells: modular pieces (wall, window wall, corner, door, roof) on one grid. Buildify (free Geometry Nodes library) can assemble them; it ships no pieces of its own.
- Paid generators (`generate_3d`, `render_cloud`, image or video generation): ask the user first.

## 3. Real interiors

**Scale** (metres, 1 unit = 1 m). Apply scale before export.

| Thing | Size |
|---|---|
| Door | 2.1 high, 0.9 wide |
| Ceiling | 2.7 to 3.2 |
| Window sill | 0.9 |
| Table | 0.75 high |
| Chair seat | 0.45 high |
| Kitchen counter | 0.9 high |
| Walking space | at least 0.9 wide |

**Layout**
1. Name who uses the room and for what. Choose furniture from that.
2. One focal point (fireplace, window, bed, counter) that the furniture faces.
3. Place large pieces first, then medium, then small clusters of odd number.
4. Layer it: rug, furniture, wall items, ceiling fixture, plants and clutter.
5. No floating objects, nothing cutting through anything, no furniture blocking a door.
6. Turn small things a few degrees; perfect rows look machine-made.

**Materials**
- PBR with roughness variation; no flat single-colour surfaces on large areas.
- Palette: about 60% main, 30% second, 10% accent.
- Bevel visible hard edges slightly so they catch light.
- Same texel density across the room.

**Light** (most of the quality comes from here)
- A warm lamp or two (about 2700 to 3000 K) plus cooler window light.
- Light the focal point most. Leave some corners darker.
- Never one even light in the middle of the ceiling.
- Bake lighting for the game where the engine allows.

**Budget:** agree triangle and texture limits for the target device before building. Instance repeated props and share materials.

## 4. Fake interiors (interior mapping)

A window is a flat quad. A shader casts the view ray into an imaginary box behind it and samples a picture of a room. Good for rooms seen from outside.

**Make the room picture**
1. Build the room as a box with the same width, height and depth the shader will use. Leave the window wall open.
2. Furnish and light it as in section 3. Keep tall objects near the walls: the picture is flattened onto the box, so things in the middle distort.
3. Put a camera at the exact centre of the box. With Cycles, render an equirectangular panorama (2:1, for example 1024 x 512). The camera properties differ between Blender versions, so read them before setting.
4. Test first with a room whose six sides have different colours and labels, to catch flips and rotations.
5. Make 8 to 16 rooms and pick one per window at random. Add blinds, curtains or unlit windows so repeats do not show.

**Shader (three.js, untested starting point).** The window is a `PlaneGeometry(size.x, size.y)` facing +Z; the room lies behind it.

```glsl
// vertex
varying vec3 vPos;
varying vec3 vEye;
void main() {
  vPos = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}

// fragment
uniform sampler2D room;   // equirectangular; wrapS repeat, linear filter, no mipmaps
uniform vec2 size;
uniform float depth;
varying vec3 vPos;
varying vec3 vEye;
void main() {
  vec3 halfSize = vec3(size * 0.5, depth * 0.5);
  vec3 ro = vPos + vec3(0.0, 0.0, halfSize.z);   // relative to the box centre
  vec3 rd = normalize(vPos - vEye);
  vec3 t3 = (sign(rd) * halfSize - ro) / rd;
  float t = min(min(t3.x, t3.y), t3.z);
  vec3 d = normalize(ro + rd * t);
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(d.y) / 3.1415927 + 0.5);
  gl_FragColor = texture2D(room, uv);
  #include <colorspace_fragment>
}
```

Set the texture's `colorSpace` to sRGB. For Unity or other engines use the same maths, or a ready shader, after checking its licence.

**Better results:** add a front layer (curtains, a person, plants) on a second plane inside the box. Capturing several views with depth gives true parallax for furniture; do that only if the single panorama looks too flat.

## 5. Check before calling it done
- Render from player height and, for windows, from straight on, a steep side angle and below.
- Look at every render. Check scale against a 1.75 m figure, floating or clipping objects, flat lighting, stretched textures.
- Fake rooms: move the camera and confirm the walls shift correctly and nothing is mirrored.
- Export (glTF for web), load it in the engine and check it there; report triangles, textures and draw calls.
- Save large files where the user keeps project media, and close Blender when finished.
