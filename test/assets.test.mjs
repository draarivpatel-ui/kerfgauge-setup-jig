import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(root, f), 'utf8');

test('package uses local Node tests and the manifold3d Python generator wrapper', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.test, 'node --test');
  assert.equal(pkg.scripts.generate, 'node src/generate.mjs');
  assert.match(read('src/generate.mjs'), /cad\/generate_kerfgauge\.py/);
});
test('documentation states the real prototype boundary and revised support-free print contract', () => {
  const readme = read('README.md');
  assert.match(readme, /manifold3d/i);
  assert.match(readme, /no claim that this design has been printed/i);
  assert.match(readme, /zero unsupported horizontal underside/i);
  assert.match(readme, /positive dovetail retention/i);
  const listing = read('MAKERWORLD_LISTING.md');
  assert.match(listing, /three real, in-hand photographs/i);
  assert.match(listing, /Do \*\*not\*\* upload/i);
  assert.match(listing, /No safety certification/i);
  for (const file of ['README.md', 'MAKERWORLD_LISTING.md', 'index.html']) assert.doesNotMatch(read(file), /C:\\|\/Users\/|\/home\//);
});
test('OpenSCAD reference assembles runner and wedge instead of laying parts side by side', () => {
  const scad = read('scad/kerfgauge_flexfeather.scad');
  for (const pattern of [/channel_opening_width = 15\.6/, /runner_bottom_width = 14\.9/, /positive_retention_overlap/, /module assembly/, /runner_in_channel/, /wedge_in_runner/]) assert.match(scad, pattern);
  assert.match(scad, /rotate\(\[180,0,0\]\)/);
});
test('offline calculator has no external runtime dependencies', () => {
  const html = read('index.html');
  assert.equal(/<script[^>]+src=/i.test(html), false);
  assert.equal(/<link[^>]+href=/i.test(html), false);
  assert.match(html, /steps=\[2,3,4,5,6,8,10,12\]/);
});
