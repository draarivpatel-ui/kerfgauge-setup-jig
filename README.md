# KerfGauge & FlexFeather

Parametric, zero-dependency, local-only geometry package for **KerfGauge & FlexFeather — Modular Blade-Height Setup Block & Compliant Miter-Slot Featherboard Jig**, prepared as a draft entry for the MakerWorld Jigs Contest.

The printable kit contains:

- a stepped metric blade-height and router-bit depth setup gauge with 2, 3, 4, 5, 6, 8, 10, and 12 mm datum lands;
- a compliant flex-finger featherboard body with eight angled cantilever spring fingers;
- a split expanding-wedge runner bar sized for a standard 19.05 mm (3/4 in) miter slot;
- a separate tapered printed expansion key;
- no screws, nuts, bolts, metal springs, magnets, adhesives, or other hardware in the core mechanism.

## Status

This is a **procedural design prototype**. The repository contains generators, STLs, audits, tests, and documentation, but there is **no claim that this design has been printed**. Real print photographs and measured fit notes are mandatory before any MakerWorld upload. The project does not upload, register, deploy, or submit anything.

## Requirements

- Node.js 18.17 or newer for generation, tests, and audits
- OpenSCAD only if you want to inspect or customize the reference `.scad` model
- No npm packages, CDN assets, network services, or external runtime dependencies

## Quick start

```sh
npm run generate
npm run audit
npm test
```

Equivalent direct commands:

```sh
node src/generate.mjs
node src/audit.mjs
node --test
```

Generated binary STL files and `manifest.json` are written to `dist/`. Generation is deterministic: repeated runs with unchanged inputs produce identical bytes and SHA-256 hashes.

## Printable parts

| File | Quantity for one kit | Function |
|---|---:|---|
| `setup_gauge_block.stl` | 1 | Monolithic stepped 2/3/4/5/6/8/10/12 mm setup block |
| `flex_featherboard.stl` | 1 | Featherboard heel, runner channel, and eight compliant angled fingers |
| `split_miter_runner.stl` | 1 | Split 19.05 mm miter-slot runner with tapered expansion gap |
| `expansion_wedge_key.stl` | 1 | Printed tapered key that expands the split runner cheeks |

## Mechanical design contract

Nominal values are defined in `src/params.mjs` and mirrored in `scad/kerfgauge_flexfeather.scad`:

- gauge footprint: 96 × 32 mm;
- gauge tread depth: 12 mm per datum;
- featherboard body width: 60 mm;
- finger count: 8;
- finger width: 4.4 mm;
- finger gap: 2.0 mm;
- finger thickness: 2.8 mm;
- audited cantilever free length: 54 mm;
- design deflection: 8 mm;
- maximum cantilever surface strain at design deflection: about 1.152%, below the 2.0% audit limit;
- standard miter-slot width: 19.05 mm;
- unexpanded runner width: 18.30 mm, leaving 0.375 mm per side;
- featherboard runner channel: 19.0 × 8.0 mm;
- runner height: 7.6 mm, leaving 0.4 mm vertical channel clearance;
- runner expansion capacity: 19.70 mm nominal, providing 0.65 mm width margin over the slot before cheek compliance and print variation;
- minimum audited structural wall: 2.4 mm;
- bed limit: 180 × 180 mm.

The strict audit in `src/audit.mjs` checks these relationships plus watertight manifold edge topology, positive enclosed volume, degenerate triangles, required file presence, clearance ranges, cantilever strain, and bed fit.

## Offline calculator

Open `index.html` directly in a browser. It is intentionally self-contained and has no external scripts, fonts, images, stylesheets, or network calls. It provides:

- kerf-loss and rough-stock layout estimates;
- repeated cutting pitch calculations;
- nearest 2–12 mm gauge-step selection;
- rectangular cantilever stiffness using `k = 3·E·I / L³`;
- maximum surface strain using `εmax = 3·t·δ / (2·L²)`;
- PLA/PETG modulus presets;
- an annotated geometry diagram.

The calculator is a planning aid, not a substitute for measuring real kerf, test-flexing printed parts, or following the safety instructions supplied with woodworking machinery.

## OpenSCAD model

`scad/kerfgauge_flexfeather.scad` is a parametric reference implementation with a `part` selector:

- `assembly`
- `setup_gauge_block`
- `flex_featherboard`
- `split_miter_runner`
- `expansion_wedge_key`

The pure Node generator is the deterministic source of the included binary STL files. The OpenSCAD model is provided for inspection, remixing, and user customization.

## Repository layout

```text
src/params.mjs       immutable design constants and derived mechanical formulas
src/geometry.mjs     dependency-free mesh primitives and topology analysis
src/stl.mjs          binary STL writer/parser and SHA-256 helpers
src/parts.mjs        procedural printable-part construction
src/generate.mjs     deterministic STL and manifest generator
src/audit.mjs        strict mechanical, clearance, strain, manifold, volume, and bed-fit audit
scad/                parametric OpenSCAD reference source
test/                deterministic node:test suite
index.html           offline interactive calculator and geometry diagram
MAKERWORLD_LISTING.md gated draft listing copy
dist/                generated binary STLs and manifest
```

## Use and validation boundary

Woodworking machinery can cause severe injury. This documentation does not certify the jig for any machine, material, feed rate, or use case. If a physical print is made, inspect it for cracks, verify runner and wedge fit away from the blade, test finger compliance gradually, keep the setup outside blade contact zones, and follow the machine manufacturer's instructions. Do not use a cracked, delaminated, loosely retained, or otherwise suspect printed jig.

## MakerWorld publication boundary

`MAKERWORLD_LISTING.md` is draft copy only. It explicitly requires three real in-hand photographs before manual upload and prohibits fake print claims. Do not treat generated geometry or this documentation as evidence of a successful physical print.

## License

CC0-1.0. See the package metadata and listing draft before republication.
