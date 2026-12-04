import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generate } from '../src/generate.mjs';
import { auditDirectory } from '../src/audit.mjs';
import { inspectBinarySTL } from '../src/stl.mjs';
import {
  DEFAULT_PARAMS,
  fingerFreeLength,
  fingerMaxStrainPercent,
  fingerMomentOfInertia,
  fingerSideMargin,
  fingerStiffnessByMaterial,
  gaugeTotalLength,
  minimumStructuralWall,
  runnerChannelClearancePerSide,
  runnerChannelVerticalClearance,
  runnerSlotClearancePerSide,
  validateParams,
  wedgeExpansionCapacity,
  wedgeExpansionMargin
} from '../src/params.mjs';

const dirs = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'kerfgauge-test-'));
  dirs.push(dir);
  return dir;
}
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test('generator writes all required binary STL parts and manifest', () => {
  const dir = tempDir();
  const manifest = generate(dir);
  assert.equal(manifest.parts.length, 4);
  assert.deepEqual(manifest.parts.map((p) => p.file), [
    'setup_gauge_block.stl',
    'flex_featherboard.stl',
    'split_miter_runner.stl',
    'expansion_wedge_key.stl'
  ]);
  for (const part of manifest.parts) {
    const bytes = readFileSync(join(dir, part.file));
    assert.equal(bytes.length, part.bytes);
    assert.equal(bytes.readUInt32LE(80), part.triangles);
    assert.equal(bytes.length, 84 + part.triangles * 50);
  }
});

test('generator is byte-for-byte deterministic across independent runs', () => {
  const a = tempDir();
  const b = tempDir();
  const ma = generate(a);
  const mb = generate(b);
  assert.deepEqual(ma, mb);
  for (const part of ma.parts) {
    assert.equal(part.sha256, mb.parts.find((p) => p.file === part.file).sha256);
  }
});

test('strict audit passes generated output with zero failures', () => {
  const dir = tempDir();
  generate(dir);
  const report = auditDirectory(dir);
  assert.equal(report.pass, true, JSON.stringify(report.checks.filter((c) => !c.pass), null, 2));
  assert.equal(report.summary.failed, 0);
  assert.equal(report.summary.total, 40);
  assert.ok(report.summary.totalTriangles >= 200);
});

test('every generated STL is binary, watertight, positive-volume, and bed-sized', () => {
  const dir = tempDir();
  const manifest = generate(dir);
  for (const part of manifest.parts) {
    const info = inspectBinarySTL(readFileSync(join(dir, part.file)), part.file);
    assert.equal(info.nonmanifoldEdges, 0, part.file);
    assert.equal(info.boundaryEdges, 0, part.file);
    assert.equal(info.degenerateTriangles, 0, part.file);
    assert.ok(Math.abs(info.signedVolume) > 10, part.file);
    assert.ok(info.bounds.size[0] <= DEFAULT_PARAMS.printer.bedX, part.file);
    assert.ok(info.bounds.size[1] <= DEFAULT_PARAMS.printer.bedY, part.file);
  }
});

test('derived mechanical parameters match design contract', () => {
  assert.equal(gaugeTotalLength(), 96);
  assert.ok(Math.abs(runnerSlotClearancePerSide() - 0.375) < 1e-9);
  assert.ok(Math.abs(runnerChannelClearancePerSide() - 0.35) < 1e-9);
  assert.ok(Math.abs(runnerChannelVerticalClearance() - 0.4) < 1e-9);
  assert.equal(fingerFreeLength(), 48);
  assert.ok(Math.abs(fingerSideMargin() - 5.4) < 1e-9);
  assert.ok(Math.abs(fingerMomentOfInertia() - 8.049066666666665) < 1e-9);
  assert.ok(Math.abs(fingerMaxStrainPercent() - 1.4583333333333333) < 1e-9);
  const stiffness = fingerStiffnessByMaterial();
  assert.ok(Math.abs(stiffness.PLA - 0.7642071759259258) < 1e-9);
  assert.ok(Math.abs(stiffness.PETG - 0.45852430555555546) < 1e-9);
  assert.ok(Math.abs(wedgeExpansionCapacity() - 19.7) < 1e-9);
  assert.ok(Math.abs(wedgeExpansionMargin() - 0.65) < 1e-9);
  assert.equal(minimumStructuralWall(), 2.8);
  assert.deepEqual(validateParams(), []);
});
