import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED_PARTS = ['setup_gauge_block.stl', 'flex_featherboard.stl', 'split_miter_runner.stl', 'expansion_wedge_key.stl'];
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
const check = (id, pass, detail, actual, expected) => ({ id, pass: Boolean(pass), detail, actual, expected });
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

export function auditDirectory(outputDir) {
  const checks = [];
  const dimPath = join(outputDir, 'dimensions.json');
  checks.push(check('dimensions-json-present', existsSync(dimPath), 'byte-reproducible dimensions.json exists', existsSync(dimPath), true));
  if (!existsSync(dimPath)) return finish(checks);
  const dims = JSON.parse(readFileSync(dimPath, 'utf8'));
  checks.push(check('dimensions-schema', dims.schema === 'kerfgauge-flexfeather-dimensions/v2', 'dimensions schema identifies the boolean v2 design', dims.schema, 'kerfgauge-flexfeather-dimensions/v2'));
  for (const file of REQUIRED_PARTS) {
    const path = join(outputDir, file);
    const exists = existsSync(path);
    checks.push(check(`present-${file}`, exists, `${file} is present`, exists, true));
    if (!exists) continue;
    const bytes = readFileSync(path);
    const hash = sha256(bytes);
    const part = dims.parts?.[file];
    checks.push(check(`sha256-${file}`, part && hash === part.sha256 && dims.artifacts?.[file] === hash, `${file} bytes match dimensions.json artifact hash`, hash, part?.sha256));
    const m = part?.printMetrics ?? {};
    checks.push(check(`single-shell-${file}`, m.shellCount === 1 && m.watertight === true && m.windingConsistent === true, `${file} is one watertight winding-consistent manifold shell`, [m.shellCount, m.watertight, m.windingConsistent], [1, true, true]));
    checks.push(check(`print-orientation-${file}`, near(m.zMinMm, 0) && m.unsupportedHorizontalUndersideAreaMm2 === 0 && m.unsupportedOverhangAreaMm2 === 0 && m.firstLayerIslandCount === 1, `${file} prints at zmin 0 with zero unsupported horizontal underside, zero over-45 unsupported area, and one first-layer island`, [m.zMinMm, m.unsupportedHorizontalUndersideAreaMm2, m.unsupportedOverhangAreaMm2, m.firstLayerIslandCount], [0, 0, 0, 1]));
    checks.push(check(`bed-fit-${file}`, m.bboxMm?.size?.[0] <= 180 && m.bboxMm?.size?.[1] <= 180, `${file} fits a 180 x 180 mm bed in supplied print orientation`, m.bboxMm?.size, '<= 180 x 180'));
  }
  const d = dims.derived ?? {};
  checks.push(check('runner-slot-clearance', near(d.runnerSlotClearancePerSideMm, 0.375), 'unexpanded runner keeps 0.375 mm per-side clearance in a 19.05 mm miter slot', d.runnerSlotClearancePerSideMm, 0.375));
  checks.push(check('channel-clearance', near(d.runnerChannelClearancePerSideMm, 0.35) && near(d.runnerChannelOpeningClearancePerSideMm, 0.35), 'matching dovetail runner/channel clearance is 0.35 mm per side', [d.runnerChannelClearancePerSideMm, d.runnerChannelOpeningClearancePerSideMm], [0.35, 0.35]));
  checks.push(check('positive-retention-overlap', near(d.positiveRetentionOverlapPerSideMm, 1.35), 'dovetail runner shoulders are positively captured with 1.35 mm overlap per side', d.positiveRetentionOverlapPerSideMm, 1.35));
  checks.push(check('vertical-channel-clearance', near(d.runnerChannelVerticalClearanceMm, 0.6), 'runner has controlled vertical channel clearance', d.runnerChannelVerticalClearanceMm, 0.6));
  checks.push(check('finger-strain', near(d.fingerMaxStrainPercent, 1.458333, 1e-5), 'flat cantilever finger strain remains about 1.458 percent at design deflection', d.fingerMaxStrainPercent, 1.458333));
  checks.push(check('expansion-margin', near(d.runnerExpansionMarginMm, 0.65), 'tapered key expansion capacity exceeds nominal slot width by 0.65 mm', d.runnerExpansionMarginMm, 0.65));
  const probes = dims.assembly?.probes ?? [];
  checks.push(check('assembly-probe-count', probes.length === 2, 'runner/channel and wedge/runner assembly probes exist', probes.length, 2));
  checks.push(check('assembly-zero-interference', probes.every((p) => p.intersectionVolumeMm3 === 0), 'nominal runner/channel and insertion wedge/runner assemblies have zero positive-volume interference', probes.map((p) => p.intersectionVolumeMm3), 'all zero'));
  checks.push(check('wedge-insertion-gap', (probes[1]?.minimumGapMm ?? 0) >= 0.25, 'insertion-position wedge mesh probe has positive clearance before the expansion stroke', probes[1]?.minimumGapMm, '>= 0.25'));
  const sweep = dims.assembly?.wedgeInsertionSweep ?? {};
  checks.push(check(
    'wedge-insertion-sweep-clearance',
    sweep.collisionCount === 0 && sweep.minimumClearanceMm >= 0.25 && sweep.minimumClearanceMm <= 0.35,
    'deterministic wedge insertion sweep over the 45 mm clearance travel has zero collisions and 0.25..0.35 mm minimum per-side clearance',
    [sweep.sampleCount, sweep.collisionCount, sweep.minimumClearanceMm],
    'samples > 100000, 0 collisions, 0.25..0.35 mm'
  ));
  checks.push(check(
    'wedge-insertion-sweep-deterministic-grid',
    sweep.insertionClearanceDepthMm === 45 && sweep.depthStepMm === 0.25 && sweep.stationStepMm === 0.02 && sweep.sampleCount > 100000,
    'insertion sweep uses the deterministic 0.25 mm depth and 0.02 mm station grid across the full clearance travel',
    [sweep.insertionClearanceDepthMm, sweep.depthStepMm, sweep.stationStepMm, sweep.sampleCount],
    [45, 0.25, 0.02, '> 100000']
  ));
  const stop = dims.assembly?.wedgeRetentionStop ?? {};
  checks.push(check(
    'wedge-positive-retention-stop',
    stop.positiveAxialStop === true && stop.handleShoulderOverlapPerSideMm >= 0.35 && stop.handleFlareBeyondKeyPerSideMm > 0,
    'flared wedge handle forms a positive over-insertion stop independent of friction',
    [stop.handleShoulderOverlapPerSideMm, stop.handleFlareBeyondKeyPerSideMm, stop.handleHeightAboveRunnerMm],
    'positive shoulder overlap, flare, and height rise'
  ));
  checks.push(check('assembly-documentation', dims.assembly?.runnerInChannel === true && dims.assembly?.wedgeInRunnerAtInsertionPosition === true && /dovetail/.test(dims.assembly?.positiveRetention ?? '') && /over-insertion stop/.test(dims.assembly?.positiveRetention ?? ''), 'dimensions document the real assembled stack, positive dovetail/end-stop retention, and wedge stop', dims.assembly?.positiveRetention, 'dovetail and positive over-insertion stop'));
  return finish(checks);
}
function finish(checks) {
  const failures = checks.filter((c) => !c.pass);
  return { pass: failures.length === 0, checks, summary: { total: checks.length, passed: checks.length - failures.length, failed: failures.length } };
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dir = process.argv[2] ?? join(root, 'dist');
  const report = auditDirectory(dir);
  console.log(`KerfGauge & FlexFeather strict mechanical/printability audit: ${report.pass ? 'PASS' : 'FAIL'}`);
  for (const c of report.checks) {
    console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id}  ${c.detail}`);
    if (!c.pass) console.log(`      actual: ${JSON.stringify(c.actual)}; expected: ${JSON.stringify(c.expected)}`);
  }
  console.log(`Summary: ${report.summary.passed}/${report.summary.total} checks passed, ${report.summary.failed} failed`);
  process.exitCode = report.pass ? 0 : 1;
}
