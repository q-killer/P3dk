# P3dK tests

Automated checks for p3dk.com. They open the local `index.html` in a headless browser, serve the CDN libraries from `node_modules`, and block every other network request, so they never touch the live site. This folder and `.github` are listed in `.assetsignore`, so they are not uploaded to p3dk.com.

```
cd tests
npm install
npx playwright install chromium firefox webkit
npm run fixtures          # builds the test meshes in fixtures/
node run-all.mjs          # every suite in Chromium
BROWSER=firefox node run-all.mjs
node run.mjs fuzz         # one suite
```

| Suite | What it checks |
|---|---|
| io | every import format, URL load, drag and drop, corrupt files |
| export | every export format re-imports; 3MF package layout; resize before export |
| orient | exported files stay upright (Z height) for slicers |
| roundtrip | every format to every format and back, a long chain through all formats, edits survive |
| ops | repair, undo/redo, twist, smooth, hollow, elongate |
| cut | every pattern, emboss, Skin Deep, cleaver halves, pins |
| fit | printer-bed setting and presets, split to fit the bed (piece count, sizes, pins, ZIP contents, watertight pieces) |
| connect | splitter connectors (pins, push-fit plugs, loose tenons, magnet sockets; round and square): watertight halves, socket volumes, the fit gap, bed fit with each type, saved settings |
| matrix | every operation on several shapes must stay printable (watertight, manifold, positive volume, no broken triangles), and its output must match `golden/golden.json` |
| fuzz | broken and extreme meshes, seeded random meshes, extreme settings on every tool, rapid repeated clicks |
| misc | supports, splats, CFD, command palette, search, visuals |
| layout | the portrait bottom-sheet layout follows the window's shape and switches back when it's wide again |
| hide | the hidden features stay hidden |
| slice | exported files go through PrusaSlicer's command line and must be manifold, the right size, and produce G-code |
| slicer | Slice Forge in the browser (three-slicer): G-code homes, stays on the bed, is as tall as the part, has supports when asked, hands over to Wave Forge |
| multicolor | Slice Forge multi-color and the Elegoo Centauri Carbon 2 preset: Elegoo's start, end and swap G-code, painting by click, one color per piece, purge tower, refusals |
| vase | Slice Forge vase mode (one wall in a spiral on a solid bottom) and the panel search box |
| tools | round edges, fillet corners, grow, shrink, TPMS lattices, STEP export, welded exports, glTF import, large-mesh decimation, Fibonacci Loom sliders, curve wrap, exclusion zones |
| ui | keyboard shortcuts, every slash command, size lock, part rotation, right-click menu, camera feed, about box, material sliders, theme, CFD controls, closing a splat, the gear page, site files, saved session |
| gcode | Wave Forge from an opened .gcode or .gco file, and Slice Forge download, brim, infill, walls, pattern and printer presets |
| snap | the snap engine (vertex, mid, edge, face center, face, hole centers, filter, Alt, off), Measure, Lay on face, Pick the cut, the right-click menu actions, the tool keys and where each control sits in the panels |
| sliders | every slider changes what it should (the part, the G-code, the files or the wind tunnel flow); the wind tunnel's air goes around the part and never inside; a new slider without a check fails |
| memory | nothing piles up when a tool is used again and again: geometries, download links, the engine's heap after a lattice, undo copies, the slicing worker, splat and wind tunnel buffers, mechanism previews |
| flex | Flex Foundry: every mechanism, at small, default and large sizes in PLA, PETG and TPU, comes out as the right number of separate pieces with the set gap, needs no supports, moves without its parts running into each other, and keeps its springs under the filament's limit; the preview, the bed button and the saved gap |
| screenshot | fixed views compared pixel by pixel with `golden/screens/<browser>-<system>/` |

`known-failures.json` lists failures that are already known (hidden features and bugs found by these tests). `run-all.mjs` exits with an error only for a failure that isn't on that list, and tells you when a known one starts passing.

GitHub runs save their own pictures under `golden/screens/<browser>-linux-ci/` on the first run (shown as skipped) and upload them with the results. Commit those once from the run's download so later runs compare against them.

After a deliberate change to an operation's output or the look of the page:
`UPDATE_GOLDEN=1 node run.mjs matrix` and `UPDATE_SCREENS=1 node run.mjs screenshot`.

Where Playwright's own browsers can't be installed, `SPARTICUZ=1` uses @sparticuz/chromium (software WebGL; install it first with `npm install --no-save @sparticuz/chromium`), or `CHROME_PATH=/path/to/chrome` uses any Chromium.
