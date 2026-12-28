# P3dK — Architecture
**p3dk.com | Zero-install | CDN-first | PEAK IS PEAK.**

Updated December 19, 2026 to match the code. Anything marked **Planned** is an idea that isn't built yet.

---

## The One-Paragraph Pitch

P3dK is a 3D-printing workbench that runs entirely in a browser tab. You open a mesh, repair it, cut patterns and
lattices into it, split it to fit the bed with real connectors, slice it to G-code and export it. There's no
install, no account and no upload. The goal is the whole path from a phone scan to a physics-optimized,
print-ready part in one tab. The scan end and the optimization end of that path aren't finished yet (see
What's built).

---

## What's built

The app is one file, `index.html` (about 400 KB), with the libraries listed under CDN-First Philosophy loaded from jsDelivr.
Here are the panels, in the order the app shows them:

| Panel | What it does today |
|---|---|
| Σ I/O | Opens STL, OBJ, PLY, 3MF, GLB/glTF, splats (.ply .spz .sog .rad .splat .ksplat) and G-code (.gcode .gco), from a file, drag and drop or a URL. Heal (manifold-3d repair), restore, size lock. Exports STL, PLY, 3MF, GLB, OBJ and STEP (planar B-rep, up to 60,000 triangles). A fresh visit opens the low-poly rose vase demo (`demo/rose-vase.stl`; `?nodemo` skips it). |
| λ View + Snap | Front, top, iso and fit views; the snap filter (vertex, mid, center, edge, face) and 1 mm grid snap; Measure and Lay on face; material color, metalness, roughness, wireframe, ghost, grid, stars, theme, camera feed and its opacity. |
| Φ Fibonacci Loom | 12 pattern cuts on a picked face (hex, tri, hyperbolic tri, square, brick, diamond, Moroccan, herringbone, circuit, Islamic 8-star, Voronoi, emoji/text), with sliders for cell scale, density, strut, inset, rotation and depth. Also emboss, Skin Deep, curve wrap and exclusion zones. |
| ◇ Shape | Twist. Hollow, with an open face for vases and cups. Round edges, fillet corners, grow and shrink. Lattice infill or whole-part lattice (gyroid, Schwarz P, diamond, Neovius, I-WP, lidinoid, Fischer-Koch S, split P). Smooth. |
| ↔ Elongate | Stretch or compress a part along X, Y or Z at a chosen position, one or more times. |
| ✂ Occam Cleaver | Cut planes on X, Y and Z, set by slider or picked on the part, giving two STLs or keeping half A. Connectors on cuts: pins, push-fit plugs, loose tenons or magnet sockets, round or square, with size, length, count and fit gap. Split to fit the printer bed, as a ZIP. |
| ⨁ Hephaestus Pin | Drag-placed holes and bosses, with live diameter and depth, plus grid snap and center snap. |
| ⟁ Flex Foundry | Working mechanisms that print in one go with no hardware and no supports: fit test, pin hinge, fold-up box (panels take a Loom pattern), click box, slide bolt, click switch, ratchet dial, film hinge. PLA, PETG or TPU sets the spring lengths; one fit gap sets every clearance. A moving preview, then TO BED makes it the current part (see Flex Foundry below). |
| ✶ Splat Forge | Views Gaussian splats with Gaussian-Splat-Lite (GaussianSplats3D handles .ksplat and steps in as the fallback). Turns a splat into a watertight voxel mesh, with sliders for alpha cut, voxel size and max splats, plus smoothing. |
| ⧉ Slice Forge | Slices in the browser with three-slicer. It has 9 printer presets (Elegoo, Bambu Lab, Prusa, Creality) and PLA, PETG, ABS or TPU, with settings for layer height, walls, infill and pattern. It also does brim, tree or grid supports and vase mode, plus multi-color painting for the Elegoo Centauri Carbon 2. It hands its G-code to Wave Forge. |
| ∿ Wave Forge | Opens G-code sliced without supports, and replaces flat overhangs (and bridges, if you choose) with support-free wave paths. |
| Ψ CFD Tunnel | A particle wind tunnel around the part (see Wind tunnel below). |

Three panels exist but are hidden for now:
- **Support Foundry:** overhang scan, Doric, Ionic and Gothic columns, and grapevine vines. Merging the supports into the part fails.
- **Architect's Compass:** the topology bake fails with "no geometry". Its solver is a density-gradient stress proxy, not full FEA.
- **Indra's Net:** a WebXR depth scan, then TSDF, then marching cubes. It needs a phone with a depth sensor.

Also built: the snap engine and its tools (see Snapping below), undo and redo, a session saved in IndexedDB (restoring it after a reload is a known bug), the view cube,
slash commands, panel search and the gear page (`gear.html`, served as `/gear`).

Known bugs are listed in `tests/known-failures.json`.

---

## Snapping

One snap engine serves every tool that picks a point on the part: Measure, Lay on face, Pick the cut, the right-click menu
and the hole and boss tool. For each geometry it works out once, and keeps until the part changes:

- the welded vertices,
- the flat regions (triangles that share a plane) with their area-weighted centers,
- the sharp edges: open edges, and edges where two regions meet at more than 20 degrees,
- round edges, found on demand by walking sharp edges that keep turning by 0.5 to 46 degrees and checking that the
  points lie on one circle. This finds hole and boss centers and their diameters.

Under the cursor it picks, in this order: a vertex, a round edge's center, an edge's middle, a point on a sharp edge,
a flat face's center, or a plain point on the face. The tolerance is 12 pixels. The filter in View + Snap turns each
kind on or off, S turns snapping off, and holding Alt places a plain point. Parts over 300,000 triangles snap only
to the triangle under the cursor.

Tool bar (next to undo and redo) and keys: M measure, F lay on face, K pick the cut (Shift+click cuts across the
screen), S snap, 1 2 3 views, 0 fit, ? the key list. The mouse wheel zooms; hold P while turning it to step through the Fibonacci Loom patterns. Lay on face is an ordinary edit, so Ctrl+Z undoes it.

---

## Flex Foundry

`FX_KINDS` holds one entry per mechanism: name, text, up to three sizes and `build(p,k)`, which returns the solids (Z up) with a `move(point,s)`
each for the preview. To add a mechanism, add an entry; the panel, the motion slider, the checks and the bed button need nothing else.

- **Springs bend flat on the bed.** Printed PLA and PETG break at about 2 % stretch across the layers, and take 3 to 6 % along them.
- **Length comes from the filament.** `fxArm`, `fxLeaf` and `fxSnap` turn a thickness, a travel and an allowed stretch into a length. The allowed
  stretch is Bayer's snap-fit rule (70 % of yield for a few uses, 60 % of that for daily use) on UltiMaker's printed-bar data.
- **Loose parts are held by 45 degree shapes** (cones in the hinges, V edges on the bolt and the dial), so nothing needs supports.
- **Creases are for folding, pins are for turning.** The fold-up box can join its panels with strips 0.4 mm thick (`fxBend` curls them in the
  preview), which makes it one flat piece, or with pin hinges, which last longer.
- **Clasps hold the box along whole edges.** A creased flap wraps each corner and the lid's front, and its rail goes through slots in the next panel. A solid
  band beside the slot carries the load; a strip behind the band is the spring that lets the rail's barb snap past.
- **Every build is measured:** the panel counts the separate pieces and the smallest gap between them, and `tests/suites/flex.mjs` also moves
  each one through its whole travel and checks that its parts never run into each other.

The forces and stretches are calculated, not measured. A lamina emergent torsion (LET) hinge is left out on purpose: Brigham Young University's
patent US 9,157,497 covers it.

---

## Memory

- A tool that holds a lot of memory registers with `modReg(id,{panel,busy,free,idle,start})`. `free()` runs when its panel closes, or `idle`
  seconds after `modPoke(id)`, unless `busy()` says it's working. Slice Forge's worker, the wind tunnel and the Flex Foundry preview use it.
- `drop(object)` takes something out of the scene and frees its geometry and materials. Use it for every preview.
- A WASM heap grows but never shrinks. When the manifold-3d heap passes 64 MB, `withManifold` swaps the engine for a fresh one, so keep no
  Manifold object outside `withManifold`.
- Undo keeps positions only, at most 10 steps and 192 MB (64 MB on devices with 4 GB or less).
- `/mem` shows what is held now, and `tests/suites/memory.mjs` repeats the tools and fails if anything piles up.
- A browser can't unload library code once imported, and it decides itself when to hand freed memory back to the system.

---

## CDN-First Philosophy

**We import, we don't reimplement.** Heavy algorithms that already exist as open-source libraries load from
a CDN. We write the thin wrappers, the UI and the pipeline glue.

| Job | Library (version pinned in index.html) |
|---|---|
| 3D rendering | Three.js 0.187.0 |
| Boolean CSG and repair | manifold-3d 4.0.0 (WASM; jsDelivr, with unpkg as the fallback) |
| Splat rendering | gaussian-splat-lite 1.11.1 and @mkkellogg/gaussian-splats-3d 0.4.7 |
| Slicing | three-slicer 0.4.5 |
| Patterns, lattices, wind tunnel, scan meshing, STEP, Wave Forge | P3dK's own code in index.html |

**What we never build again:** a mesh boolean engine (manifold-3d), a 3D renderer (Three.js), a splat
renderer or a slicer engine.

---

## Wind tunnel

The tunnel traces particles (Lagrangian). It doesn't solve the Navier-Stokes equations. It shows where the air turns, stalls and leaves a wake,
but it doesn't give drag coefficients.

- RUN builds a signed distance field of the part over the tunnel box from every triangle. Ray parity decides
  inside or outside, and chamfer sweeps give the distance.
- Each frame, the CPU moves every particle back toward the wind. Near the part it removes the velocity heading
  into the surface, so the air slides around it. On the lee side the flow slows and churns, which makes the wake.
  A particle that still ends up inside gets pushed back out.
- The panel shows the particle count and how much slower than the wind the air leaves behind the part
  ("wake N% slower").
- Sliders: wind speed; particle count (10k to 200k), which applies while running and which a slow device may lower
  but never raise above your setting; and opacity. Buttons set the wind direction: +X, +Y or +Z.
- BAKE DRAG (hidden) saves a surface-impact field in `window._cfdDragField`. Nothing reads it yet.

---

## Files

```
index.html        the app (HTML, CSS and all JS in one file)
gear.html         the gear page (/gear)
demo/             rose-vase.stl, the demo part
tests/            Playwright test suites, run on every push in Chromium, Firefox and WebKit (see tests/README.md)
_headers, _redirects, robots.txt, sitemap.xml, wrangler.jsonc, .assetsignore   site config
```

The other files in the repo root and in `src/` come from earlier designs: `p3dk.html`, `cfd.js`, `main.js`, `manifold.js`, `src/modules/*`,
the scanner and Pantheon pages, and `wasm/openscad.*`. `index.html` doesn't load any of them.
They still go up with the site, because `.assetsignore` doesn't list them.

---

## Deployment

Cloudflare Workers serves the repository folder as static assets (`wrangler.jsonc`). `.assetsignore`
keeps the tests, CI config, Markdown and Python files off the site. There's no build step and no server code.

---

## Planned (not built)

- **PoissonRecon WASM** for Indra's Net scans (today they use TSDF and marching cubes).
- **Real SIMP topology optimization**, with fixed faces, loads and the material library (PLA, PETG, ABS,
  Nylon, metal). The panel and the material picker exist, but the solver is a proxy and the bake fails.
- **CFD and topology coupling:** keep the voxels that carry either structural load or aerodynamic drag.
- **Shiva Rasp** (erosion lightweighting), **Moulding Foundry** (ogee, ovolo and chamfer profiles),
  **Constructor** (parametric primitives and op history) and **Auto-Packer** (multi-part bed layout).
- **Pro and Studio keys:** one-time payments for the advanced tools, with a supports watermark on the free tier.

These are the goal workflows they would enable:
- A prosthetic socket from a phone scan, optimized and supported.
- An RC aircraft skeleton from CFD-guided topology.
- Scan to art: a splat for sharing and a printable mesh.

The phone-case workflow (Elongate, then a Fibonacci Loom pattern, then export) works today.

---

## AI Session Protocol

**Start every session:**
> "Read architecture.md. Today we are working on [ONE FEATURE]. Import existing libraries; do not
> reimplement algorithms that exist. Run the tests in tests/ before and after."
