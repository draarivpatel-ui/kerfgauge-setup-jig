import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');

test('package is zero-dependency and uses node:test', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.scripts.test, 'node --test');
});

test('offline calculator has no external network dependencies', () => {
  const html = read('index.html');
  assert.equal(/<script[^>]+src=/i.test(html), false);
  assert.equal(/<link[^>]+href=/i.test(html), false);
  const socialMeta = /<meta (?:property|name)="(?:og|twitter):[^"]+" content="https:\/\/aariv\.xyz\/kerfgauge-setup-jig\/[^"]*">/g;
  assert.equal((html.match(socialMeta) ?? []).length, 3);
  for (const marker of [
    'property="og:title"',
    'property="og:description"',
    'property="og:url" content="https://aariv.xyz/kerfgauge-setup-jig/"',
    'property="og:image" content="https://aariv.xyz/kerfgauge-setup-jig/docs/og-preview.png"',
    'name="twitter:card" content="summary_large_image"',
    'name="twitter:image" content="https://aariv.xyz/kerfgauge-setup-jig/docs/og-preview.png"'
  ]) assert.ok(html.includes(marker), marker);
  assert.equal(/https?:\/\//i.test(html.replace(socialMeta, '')), false);
  assert.equal(/@import/i.test(html), false);
  assert.match(html, /KerfGauge &amp; FlexFeather offline setup calculator/);
  assert.match(html, /k = 3·E·I \/ L³/);
  assert.match(html, /εmax = 3·t·δ \/ \(2·L²\)/);
  assert.match(html, /steps=\[2,3,4,5,6,8,10,12\]/);
  assert.match(html, /Geometry diagram/);
});

test('OpenSCAD critical parameters match generator constants', () => {
  const scad = read('scad/kerfgauge_flexfeather.scad');
  for (const pattern of [
    /gauge_steps = \[2, 3, 4, 5, 6, 8, 10, 12\]/,
    /gauge_tread_depth = 12/,
    /min_wall = 2\.4/,
    /min_clearance = 0\.35/,
    /feather_channel_width = 19/,
    /finger_count = 8/,
    /finger_width = 4\.4/,
    /finger_thickness = 2\.8/,
    /runner_slot_width_nominal = 19\.05/,
    /runner_width_rest = 18\.3/,
    /runner_mouth_gap = 6\.8/,
    /wedge_wide_width = 8\.2/,
    /printer_bed_x = 180/,
    /printer_bed_y = 180/
  ]) assert.match(scad, pattern);
  assert.match(scad, /module setup_gauge_block/);
  assert.match(scad, /module flex_featherboard/);
  assert.match(scad, /module split_miter_runner/);
  assert.match(scad, /module expansion_wedge_key/);
});

test('MakerWorld draft has mandatory real-photo gate and no fake print claim', () => {
  const listing = read('MAKERWORLD_LISTING.md');
  assert.match(listing, /three real, in-hand photographs/i);
  assert.match(listing, /zero fake print claims/i);
  assert.match(listing, /procedural design prototype/i);
  assert.match(listing, /Do \*\*not\*\* upload/i);
  assert.match(listing, /\[INSERT REAL PHOTO: full printed kit laid out with all four components\]/);
  assert.match(listing, /January 11, 2027 at 23:59 UTC/);
  assert.match(listing, /No safety certification/i);
  assert.doesNotMatch(listing, /C:\\|\/Users\/|\/home\//);
});

test('public documentation avoids machine-local paths, PII-shaped contact data, and submission claims', () => {
  for (const file of ['README.md', 'MAKERWORLD_LISTING.md', 'index.html']) {
    const text = read(file);
    assert.doesNotMatch(text, /C:\\|\/Users\/|\/home\//, file);
    assert.doesNotMatch(text, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, file);
  }
  const readme = read('README.md');
  assert.match(readme, /no claim that this design has been printed/i);
  assert.match(readme, /does not upload, register, deploy, or submit anything/i);
  assert.match(readme, /node --test/);
});
