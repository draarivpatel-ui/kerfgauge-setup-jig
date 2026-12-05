import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const source = readFileSync(join(root, 'cad/generate_kerfgauge.py'), 'utf8');

test('canonical generator uses boolean union and subtraction rather than append-only mesh concatenation', () => {
  assert.match(source, /Manifold\.batch_boolean/);
  assert.match(source, /OpType\.Add/);
  assert.match(source, /OpType\.Subtract/);
  assert.doesNotMatch(source, /combineMeshes\(/);
});
test('generator validates one shell, zmin zero, overhangs, unsupported undersides, and first-layer islands', () => {
  for (const pattern of [/shellCount != 1/, /zmin is not zero/, /unsupported over-45-degree overhang area/, /unsupported horizontal underside/, /first layer is not one connected island/]) assert.match(source, pattern);
});
test('generator models dovetail positive retention and evaluates real assembly probes', () => {
  assert.match(source, /positiveRetentionOverlapPerSideMm/);
  assert.match(source, /runner-in-positive-retention-channel/);
  assert.match(source, /wedge-at-clearance-insertion-position/);
  assert.match(source, /rotate\(\(180\.0, 0\.0, 0\.0\)\)/);
});
test('generator performs a deterministic wedge insertion sweep and positive-stop check', () => {
  assert.match(source, /def wedge_insertion_sweep/);
  assert.match(source, /collisionCount/);
  assert.match(source, /minimumClearanceMm/);
  assert.match(source, /def wedge_retention_stop/);
  assert.match(source, /handleFlareBeyondKeyPerSideMm/);
  assert.match(source, /insertionClearanceDepthMm": 45\.0/);
});
