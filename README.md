# KerfGauge & FlexFeather

Parametric local CAD package for **KerfGauge & FlexFeather**, a modular blade-height setup block and compliant miter-slot featherboard jig kit.

The v2 design corrects the audited mesh and printability defects in the first prototype:

- every printable STL is a manifold3d boolean solid with one watertight shell;
- the featherboard is supplied inverted from its use orientation, so all eight flat fingers are part of the connected z=0 first layer;
- all supplied print orientations have zmin 0, zero unsupported horizontal underside area, zero over-45 unsupported area, and one connected first-layer island;
- the runner channel is now a positive dovetail retention channel rather than a friction-only rectangular opening;
- the closed x=3 mm channel end is a positive longitudinal stop;
- the flared wedge handle is a positive over-insertion stop rather than a friction-only end;
- a deterministic 45 mm insertion sweep records zero collisions and 0.318919 mm minimum per-side clearance;
- the SCAD assembly places the runner in the channel and the wedge in the runner instead of laying disconnected parts side by side;
- `dimensions.json` records byte-reproducible artifact hashes, print metrics, assembly interference probes, and the insertion sweep.

## Status

This is a **procedural design prototype**. The repository contains generators, STLs, audits, tests, and documentation, but there is **no claim that this design has been printed**. Real print photographs and measured fit notes are mandatory before any MakerWorld upload. The project does not upload, register, deploy, or submit anything.

## Requirements

- Python 3 with `numpy`, `manifold3d`, `trimesh`, and `shapely` for generation and mesh metrics
- Node.js 18.17 or newer for tests and audits
- OpenSCAD only for inspecting or modifying the reference model

## Quick start

```sh
npm run generate
npm run audit
npm test
```

## Printable parts

| File | Quantity | Function |
|---|---:|---|
| `setup_gauge_block.stl` | 1 | Stepped 2/3/4/5/6/8/10/12 mm setup block |
| `flex_featherboard.stl` | 1 | Flat-print featherboard with eight compliant fingers and dovetail runner channel |
| `split_miter_runner.stl` | 1 | Split expanding dovetail runner for a 19.05 mm miter slot |
| `expansion_wedge_key.stl` | 1 | Printed tapered key with flared positive-stop handle |

## Mechanical design contract

- gauge footprint: 96 x 32 mm;
- finger count: 8, each 4.4 mm wide and 2.8 mm thick with 2.0 mm gaps;
- audited cantilever free length: 48 mm;
- design deflection: 8 mm; ideal maximum surface strain about 1.458%;
- standard miter-slot width: 19.05 mm;
- maximum unexpanded runner width: 18.30 mm, leaving 0.375 mm per side;
- dovetail channel maximum width: 19.0 mm, giving 0.35 mm per-side clearance;
- positive dovetail retention overlap: 1.35 mm per side;
- runner vertical channel clearance: 0.6 mm;
- nominal expansion capacity margin over the standard slot: 0.65 mm before compliance and print variation;
- deterministic insertion sweep: 45 mm travel, 0.25 mm depth steps, 0.02 mm station steps, zero collisions, 0.318919 mm minimum per-side clearance;
- wedge positive stop: 12 mm wide flared handle against a 6.8 mm runner mouth gap, 2.6 mm geometric shoulder overlap per side before compliance;
- bed limit: 180 x 180 mm.

The strict audit checks single-shell watertightness, print orientation, support-free geometry, runner clearances, positive retention overlap, strain, expansion margin, insertion sweep clearance and collision count, wedge stop geometry, and zero positive-volume interference in the nominal runner/channel and insertion-position wedge/runner assemblies.

## Print orientation

Print every part exactly in the orientation supplied in `dist/`. In particular, `flex_featherboard.stl` is intentionally inverted from the use-oriented SCAD assembly. This is what places every finger flat in the first print layer. `split_miter_runner.stl` is also inverted so its retaining shoulder profile narrows upward instead of forming a support-requiring ledge.

## OpenSCAD model

`scad/kerfgauge_flexfeather.scad` is a parametric inspection reference. Its default `assembly` mode shows the use-oriented featherboard with the runner inserted in the dovetail channel and the wedge inserted at the clearance position. The Python manifold3d generator is the deterministic source of the binary STLs.

## Use and validation boundary

Woodworking machinery can cause severe injury. This documentation does not certify the jig for any machine, material, feed rate, or use case. If a physical print is made, inspect it for cracks, verify runner and wedge fit away from the blade, test finger compliance gradually, keep the setup outside blade contact zones, and follow the machine manufacturer's instructions. Do not use a cracked, delaminated, loosely retained, or otherwise suspect printed jig.

## MakerWorld publication boundary

`MAKERWORLD_LISTING.md` is draft copy only. It explicitly requires three real in-hand photographs before manual upload and prohibits fake print claims. Do not treat generated geometry or this documentation as evidence of a successful physical print.

## License

CC0-1.0. See the package metadata and listing draft before republication.
