import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from '../src/generate.mjs';
import { auditDirectory, REQUIRED_PARTS } from '../src/audit.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dirs = [];
function tempDir(prefix = 'kerfgauge-test-') { const d = mkdtempSync(join(tmpdir(), prefix)); dirs.push(d); return d; }
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

test('audit rejects a tampered artifact hash in dimensions.json', () => {
  const dir = tempDir(); generate(dir);
  const path = join(dir, 'dimensions.json');
  const dims = JSON.parse(readFileSync(path, 'utf8'));
  dims.parts['flex_featherboard.stl'].sha256 = '0'.repeat(64);
  writeFileSync(path, JSON.stringify(dims, null, 2));
  const report = auditDirectory(dir);
  assert.equal(report.pass, false);
  assert.ok(report.checks.some((c) => c.id === 'sha256-flex_featherboard.stl' && !c.pass));
});
test('audit rejects removal of positive retention evidence', () => {
  const dir = tempDir(); generate(dir);
  const path = join(dir, 'dimensions.json');
  const dims = JSON.parse(readFileSync(path, 'utf8'));
  dims.derived.positiveRetentionOverlapPerSideMm = 0;
  writeFileSync(path, JSON.stringify(dims, null, 2));
  const report = auditDirectory(dir);
  assert.equal(report.pass, false);
  assert.ok(report.checks.some((c) => c.id === 'positive-retention-overlap' && !c.pass));
});
