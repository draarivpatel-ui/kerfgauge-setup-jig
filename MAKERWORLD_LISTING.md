# MakerWorld Listing Draft — KerfGauge & FlexFeather

> **Manual-upload gate:** Do **not** upload this listing yet. MakerWorld publication requires **three real, in-hand photographs** of the printed parts and assembled kit. This repository contains a procedural design prototype only and makes **zero fake print claims**. Capture and review real photos before any manual submission.

## Title

KerfGauge & FlexFeather — Modular Blade-Height Setup Block & Compliant Miter-Slot Featherboard Jig

## Short description

A zero-hardware printable woodworking setup and hold-down kit combining an eight-step metric blade-height/router-depth gauge, a compliant flex-finger featherboard, and a split expanding-wedge runner for standard 19.05 mm (3/4 in) miter slots.

## Required real photographs before publication

Replace every placeholder below with a genuine photograph taken after printing and assembly. Do not use renders, screenshots, or generated geometry as substitutes.

1. `[INSERT REAL PHOTO: full printed kit laid out with all four components]`
2. `[INSERT REAL PHOTO: close-up of featherboard fingers and expanding miter runner]`
3. `[INSERT REAL PHOTO: setup gauge being used for a real offline measurement demonstration]`

Recommended additional photos: the underside runner channel, the split runner before and after wedge insertion, the gauge's full step sequence, and a scale reference showing that each part fits a compact printer bed.

## Long description draft

KerfGauge & FlexFeather is a modular printable setup-and-hold-down kit for small woodworking workflows. The first component is a compact stepped gauge with metric 2, 3, 4, 5, 6, 8, 10, and 12 mm datum lands for repeatable blade-height and router-bit depth setup. Each land is 12 mm deep, giving a square or ruler enough bearing length for careful offline measurement.

The second component is a compliant featherboard body. Eight independent fingers are angled along the feed direction and modeled as rectangular cantilever beams. At the audited 48 mm free length, 2.8 mm thickness, and 8 mm design deflection, the ideal maximum surface strain is approximately 1.458%, below the project's conservative 2.0% audit limit for PLA and PETG design screening. The offline calculator exposes the exact beam equations so users can inspect the assumptions rather than treating the part as a mystery spring.

The third component is a split runner sized for a standard 19.05 mm miter slot. The v2 runner and featherboard channel use positive dovetail retention geometry plus a positive longitudinal channel stop rather than relying on a loose rectangular friction fit. At rest it is 18.30 mm wide, leaving 0.375 mm per side for insertion. A tapered central gap receives the printed expansion key. Driving the key spreads the two cheeks outward; nominal expansion capacity is 19.70 mm before accounting for cheek compliance, print variation, or slot tolerance. The key has a 12 mm wide flared positive-stop handle, and the deterministic 45 mm clearance insertion sweep records zero collisions with 0.318919 mm minimum per-side clearance before the expansion stroke. No screws, nuts, bolts, metal springs, magnets, or adhesives are required by the core mechanism.

## Design status and honesty notice

This is a **procedural design prototype**. The geometry generator, binary STLs, mechanical audit, parametric source, and offline calculator are included. There is currently **no claim that this design has been printed**, assembled, measured on machinery, or used in a woodworking operation. Validation photographs, measured dimensions, and practical print notes must be added after a real print.

No safety certification, professional approval, machine compatibility guarantee, or injury-prevention claim is made or implied.

## Print orientation draft

Print parts separately in the orientations supplied by the generated STL files:

| Part | Quantity | Draft material | Notes |
|---|---:|---|---|
| `setup_gauge_block.stl` | 1 | PLA or PETG | Flat on bed; verify step heights with calipers |
| `flex_featherboard.stl` | 1 | PETG preferred | Print in the supplied inverted flat-finger orientation; inspect finger roots and flex gradually on scrap before use |
| `split_miter_runner.stl` | 1 | PETG preferred | Print in the supplied inverted orientation; confirm free sliding and positive dovetail retention in the actual channel and slot |
| `expansion_wedge_key.stl` | 1 | PETG or PLA | Test insertion gradually; verify the flared positive-stop handle and do not force a seized wedge |

Draft starting point: 0.2 mm layers, 0.4 mm nozzle, 4 walls, 30–50% gyroid or cubic infill. These are starting settings only, not validated print instructions.

## Bill of materials

No threaded fasteners, metal hardware, springs, magnets, or adhesives are part of the core printed mechanism. Optional non-slip tape may be applied to finger tips after real-world evaluation, but it is not required by the parametric design.

## Files to upload after validation

- Generated binary STL files for the four printable parts
- `kerfgauge_flexfeather.scad` parametric source
- Optionally the offline calculator as a project resource, if the platform accepts it
- Three or more real print photographs
- Measured print notes replacing all draft-only values

Do not upload machine-local paths, personal information, generated audit logs as photos, or unverified performance claims.

## Contest checklist

- [ ] Print all parts exactly as oriented or document deliberate reorientation.
- [ ] Measure all eight gauge step heights with calibrated calipers or a trusted reference.
- [ ] Measure runner rest width, expansion behavior, and actual miter-slot width.
- [ ] Confirm that the wedge inserts and releases without cracking or permanent deformation, and verify the dovetail runner cannot pull vertically out of the channel.
- [ ] Flex every featherboard finger gradually on scrap and inspect the roots.
- [ ] Verify that the runner remains positively retained in the actual slot before considering any use near machinery.
- [ ] Capture the three mandatory real in-hand photographs.
- [ ] Replace draft print settings with observed successful settings.
- [ ] Remove unchecked claims or mark them clearly as untested.
- [ ] Manually review licensing, contest eligibility, and deadline requirements before submission.

Contest target deadline noted for planning: January 11, 2027 at 23:59 UTC. This repository does not upload, register, deploy, or submit anything.

## Safety and use boundary draft

Woodworking machinery can cause severe injury. This listing does not certify the design for a table saw, router table, bandsaw, or any other machine. If printed, validate fit and compliance away from moving cutters, keep all parts outside blade contact zones, never use cracked or loosely retained printed parts, and follow the machine manufacturer's instructions and guarding requirements.

## License draft

CC0-1.0, unless the final author chooses a different MakerWorld-compatible license before publication.
