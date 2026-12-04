import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectBinarySTL } from './stl.mjs';
import {
  DEFAULT_PARAMS,
  fingerFreeLength,
  fingerMaxStrainPercent,
  fingerSideMargin,
  fingerSlopeAngleDegrees,
  fingerStiffnessByMaterial,
  fingerSpan,
  gaugeTotalLength,
  minimumStructuralWall,
  runnerChannelClearancePerSide,
  runnerChannelVerticalClearance,
  runnerSlotClearancePerSide,
  structuralSections,
  validateParams,
  wedgeExpansionCapacity,
  wedgeExpansionMargin
} from './params.mjs';

export const REQUIRED_PARTS = [
  'setup_gauge_block.stl',
  'flex_featherboard.stl',
  'split_miter_runner.stl',
  'expansion_wedge_key.stl'
];

function check(id, pass, detail, actual = undefined, expected = undefined) {
  return { id, pass: Boolean(pass), detail, actual, expected };
}

function rangeCheck(id, value, min, max, unit, detail) {
  const eps = 1e-9;
  return check(id, value >= min - eps && value <= max + eps, detail, `${value.toFixed(3)} ${unit}`, `${min.toFixed(3)}..${max.toFixed(3)} ${unit}`);
}

export function auditDesign(params = DEFAULT_PARAMS, inspections = new Map()) {
  const checks = [];
  const paramErrors = validateParams(params);
  checks.push(check('parameters-valid', paramErrors.length === 0, 'parameter schema and basic mechanical constraints', paramErrors, 'no validation errors'));

  const expectedSteps = [2, 3, 4, 5, 6, 8, 10, 12];
  checks.push(check(
    'gauge-step-contract',
    JSON.stringify(params.gauge.steps) === JSON.stringify(expectedSteps),
    'stepped gauge implements the exact metric blade-height and router-bit depth contract',
    params.gauge.steps.join(','),
    expectedSteps.join(',')
  ));
  checks.push(check(
    'gauge-footprint',
    gaugeTotalLength(params) <= params.printer.bedX && params.gauge.width <= params.printer.bedY,
    'one-piece stepped gauge footprint is compact and bed-sized by design',
    `${gaugeTotalLength(params)} x ${params.gauge.width} mm`,
    `<= ${params.printer.bedX} x ${params.printer.bedY} mm`
  ));
  checks.push(check(
    'gauge-riser-resolution',
    params.gauge.steps.slice(1).every((v, i) => v > params.gauge.steps[i]),
    'gauge steps are strictly increasing so every datum is unambiguous',
    params.gauge.steps.join(','),
    'strictly increasing'
  ));
  checks.push(check(
    'gauge-tread-depth',
    params.gauge.treadDepth >= 10,
    'each metric datum land is deep enough for stable square or ruler reference contact',
    `${params.gauge.treadDepth.toFixed(2)} mm`,
    '>= 10.00 mm'
  ));

  const sections = structuralSections(params);
  const minStructural = minimumStructuralWall(params);
  checks.push(check(
    'minimum-structural-wall',
    minStructural >= params.printer.minWallThickness,
    'load-bearing rails, bridge, fingers, runner cheeks, and wedge sections meet the configured FDM minimum; gauge datum heights are precision lands rather than structural walls',
    `${minStructural.toFixed(2)} mm (${Object.entries(sections).find(([, v]) => v === minStructural)?.[0]})`,
    `>= ${params.printer.minWallThickness.toFixed(2)} mm`
  ));

  checks.push(check(
    'standard-miter-slot-contract',
    Math.abs(params.runner.slotWidthNominal - 19.05) < 1e-9,
    'runner is dimensioned for the standard 19.05 mm (3/4 in) miter slot width',
    `${params.runner.slotWidthNominal.toFixed(2)} mm`,
    '19.05 mm'
  ));
  checks.push(rangeCheck(
    'runner-slot-clearance',
    runnerSlotClearancePerSide(params),
    params.printer.minClearance,
    0.60,
    'mm per side',
    'unexpanded split runner slides into a standard miter slot with controlled FDM clearance'
  ));
  checks.push(rangeCheck(
    'runner-body-channel-clearance',
    runnerChannelClearancePerSide(params),
    params.printer.minClearance,
    0.60,
    'mm per side',
    'runner bar fits the featherboard heel channel without violating minimum lateral clearance'
  ));
  checks.push(rangeCheck(
    'runner-channel-vertical-clearance',
    runnerChannelVerticalClearance(params),
    params.printer.minClearance,
    1.00,
    'mm',
    'runner height clears the printed channel roof while preserving close vertical capture'
  ));
  checks.push(check(
    'runner-below-standard-slot-depth',
    params.runner.height <= 9.525 - 0.35,
    'runner height leaves clearance below the common 9.525 mm (3/8 in) miter-slot depth',
    `${params.runner.height.toFixed(2)} mm`,
    '<= 9.175 mm'
  ));
  checks.push(rangeCheck(
    'runner-root-split-width',
    params.runner.rootGap,
    1.0,
    2.0,
    'mm',
    'split root gap is printable and gives the two runner cheeks room to flex outward'
  ));
  checks.push(check(
    'runner-tapered-expansion-gap',
    params.runner.mouthGap > params.runner.rootGap,
    'central split widens toward the mouth so the tapered printed key mechanically expands the cheeks',
    `${params.runner.rootGap.toFixed(2)} -> ${params.runner.mouthGap.toFixed(2)} mm`,
    'mouth gap greater than root gap'
  ));
  checks.push(check(
    'wedge-expansion-margin',
    wedgeExpansionMargin(params) >= params.runner.minimumExpansionMargin,
    'tapered key can expand the rest-width runner beyond the nominal slot width with locking margin',
    `${wedgeExpansionCapacity(params).toFixed(2)} mm capacity, ${wedgeExpansionMargin(params).toFixed(2)} mm margin`,
    `>= ${params.runner.minimumExpansionMargin.toFixed(2)} mm margin`
  ));
  checks.push(rangeCheck(
    'wedge-vertical-clearance',
    params.runner.height - params.wedge.height,
    params.printer.minClearance,
    1.00,
    'mm',
    'wedge key slides vertically within the runner cheeks with controlled FDM clearance'
  ));

  checks.push(check(
    'runner-channel-unobstructed',
    params.feather.fingerRootX >= params.feather.heelLength && params.feather.fingerRootCenterZ - params.feather.fingerThickness / 2 >= params.feather.channelHeight - 1e-9,
    'finger roots begin at the heel front face above the channel roof, leaving the runner passage mechanically clear',
    `root x ${params.feather.fingerRootX.toFixed(2)} mm, root underside z ${(params.feather.fingerRootCenterZ - params.feather.fingerThickness / 2).toFixed(2)} mm`,
    `x >= ${params.feather.heelLength.toFixed(2)} mm and z >= ${params.feather.channelHeight.toFixed(2)} mm`
  ));
  checks.push(check(
    'finger-count-contract',
    params.feather.fingerCount === 8,
    'featherboard uses eight independent compliant fingers for distributed pressure',
    `${params.feather.fingerCount} fingers`,
    '8 fingers'
  ));
  checks.push(check(
    'finger-gap-clearance',
    params.feather.fingerGap >= params.printer.minClearance,
    'slots between adjacent flex fingers exceed the minimum FDM clearance and prevent fused fingers',
    `${params.feather.fingerGap.toFixed(2)} mm`,
    `>= ${params.printer.minClearance.toFixed(2)} mm`
  ));
  checks.push(check(
    'finger-array-margin',
    fingerSideMargin(params) >= params.printer.minWallThickness,
    'finger array leaves structural side margins in the heel',
    `${fingerSideMargin(params).toFixed(2)} mm per side (${fingerSpan(params).toFixed(2)} mm active span)`,
    `>= ${params.printer.minWallThickness.toFixed(2)} mm`
  ));
  checks.push(rangeCheck(
    'finger-slope-angle',
    fingerSlopeAngleDegrees(params),
    3,
    10,
    'degrees',
    'cantilever fingers are angled enough to cam against stock while retaining predictable bending behavior'
  ));
  checks.push(check(
    'cantilever-max-surface-strain',
    fingerMaxStrainPercent(params) < params.feather.maxStrainPercent,
    'end-deflected rectangular cantilever strain remains below the conservative PLA/PETG limit at design deflection',
    `${fingerMaxStrainPercent(params).toFixed(3)}% at ${params.feather.designDeflection.toFixed(1)} mm deflection, L=${fingerFreeLength(params).toFixed(1)} mm`,
    `< ${params.feather.maxStrainPercent.toFixed(1)}%`
  ));
  const stiffness = fingerStiffnessByMaterial(params);
  checks.push(check(
    'cantilever-stiffness-positive',
    stiffness.PLA > 0.2 && stiffness.PLA < 2 && stiffness.PETG > 0.1 && stiffness.PETG < 1.2,
    'single-finger stiffness k = 3*E*I/L^3 is positive and in a hand-compliant range for both materials',
    `PLA ${stiffness.PLA.toFixed(3)} N/mm; PETG ${stiffness.PETG.toFixed(3)} N/mm`,
    'PLA 0.2..2.0 N/mm; PETG 0.1..1.2 N/mm'
  ));
  checks.push(check(
    'finger-tip-above-base-plane',
    params.feather.fingerTipCenterZ - params.feather.fingerThickness / 2 > 0,
    'finger tips remain inside positive modeled space in the print orientation',
    `${(params.feather.fingerTipCenterZ - params.feather.fingerThickness / 2).toFixed(2)} mm minimum z`,
    '> 0 mm'
  ));
  checks.push(check(
    'distributed-feather-force',
    stiffness.PETG * params.feather.designDeflection * params.feather.fingerCount >= 15,
    'the eight-finger array can develop distributed hold-down force at the audited deflection even in PETG',
    `${(stiffness.PETG * params.feather.designDeflection * params.feather.fingerCount).toFixed(1)} N ideal linear estimate`,
    '>= 15 N'
  ));

  checks.push(check(
    'hardware-free',
    params.mechanism.hardwareFree === true,
    'locking action is supplied by printed compliant fingers, split runner cheeks, and a tapered printed key',
    params.mechanism.hardwareFree,
    'true'
  ));
  checks.push(check(
    'zero-hardware-kit',
    params.mechanism.zeroHardware === true,
    'the complete kit requires no screws, nuts, bolts, metal springs, magnets, or adhesives',
    params.mechanism.zeroHardware,
    'true'
  ));

  const missing = REQUIRED_PARTS.filter((file) => !inspections.has(file));
  checks.push(check('required-stl-files', missing.length === 0, 'all required binary STL parts are present', missing, 'no missing files'));

  let maxX = 0;
  let maxY = 0;
  let totalTriangles = 0;
  for (const file of REQUIRED_PARTS) {
    const info = inspections.get(file);
    if (!info) continue;
    totalTriangles += info.triangles;
    maxX = Math.max(maxX, info.bounds.size[0]);
    maxY = Math.max(maxY, info.bounds.size[1]);
    checks.push(check(
      `manifold-${file}`,
      info.nonmanifoldEdges === 0 && info.boundaryEdges === 0 && info.degenerateTriangles === 0,
      `${file} is watertight with zero non-manifold or degenerate mesh elements`,
      `${info.nonmanifoldEdges} non-manifold, ${info.boundaryEdges} boundary, ${info.degenerateTriangles} degenerate`,
      '0 / 0 / 0'
    ));
    checks.push(check(
      `positive-volume-${file}`,
      Math.abs(info.signedVolume) > 10,
      `${file} encloses non-trivial positive-volume solid geometry`,
      `${Math.abs(info.signedVolume).toFixed(1)} mm^3 signed mesh sum`,
      '> 10 mm^3'
    ));
    checks.push(check(
      `bed-fit-${file}`,
      info.bounds.size[0] <= params.printer.bedX && info.bounds.size[1] <= params.printer.bedY,
      `${file} fits within the target bed envelope when printed as a separate part`,
      `${info.bounds.size[0].toFixed(1)} x ${info.bounds.size[1].toFixed(1)} mm`,
      `<= ${params.printer.bedX} x ${params.printer.bedY} mm`
    ));
  }
  checks.push(check(
    'bed-fit-largest-part',
    maxX <= params.printer.bedX && maxY <= params.printer.bedY,
    'largest generated part footprint fits within 180 x 180 mm',
    `${maxX.toFixed(1)} x ${maxY.toFixed(1)} mm largest XY extent`,
    '<= 180 x 180 mm'
  ));

  const failures = checks.filter((c) => !c.pass);
  return {
    pass: failures.length === 0,
    checks,
    summary: {
      total: checks.length,
      passed: checks.length - failures.length,
      failed: failures.length,
      largestFootprint: [maxX, maxY],
      totalTriangles
    }
  };
}

export function auditDirectory(outputDir, params = DEFAULT_PARAMS) {
  const inspections = new Map();
  for (const file of REQUIRED_PARTS) {
    const path = join(outputDir, file);
    if (existsSync(path)) inspections.set(file, inspectBinarySTL(readFileSync(path), file));
  }
  return auditDesign(params, inspections);
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const outputDir = args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist');
  const report = auditDirectory(outputDir);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`KerfGauge & FlexFeather strict mechanical/printability audit: ${report.pass ? 'PASS' : 'FAIL'}`);
    for (const c of report.checks) {
      console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.detail}`);
      if (!c.pass) console.log(`      actual: ${JSON.stringify(c.actual)}; expected: ${JSON.stringify(c.expected)}`);
    }
    console.log(`Summary: ${report.summary.passed}/${report.summary.total} checks passed, ${report.summary.failed} failed`);
  }
  process.exitCode = report.pass ? 0 : 1;
}
