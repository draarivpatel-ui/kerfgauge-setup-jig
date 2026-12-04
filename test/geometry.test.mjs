import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMesh,
  createBox,
  createPrismXY,
  createPrismXZ,
  signedAreaXY,
  triangulatePolygon
} from '../src/geometry.mjs';
import { binarySTLToMesh, meshToBinarySTL } from '../src/stl.mjs';
import { buildFeatherboard, runnerCheekOutlines } from '../src/parts.mjs';
import { gaugeProfile } from '../src/params.mjs';

function expectClosed(mesh) {
  const result = analyzeMesh(mesh);
  assert.equal(result.nonmanifoldEdges, 0, `${mesh.name} non-manifold edges`);
  assert.equal(result.boundaryEdges, 0, `${mesh.name} boundary edges`);
  assert.equal(result.degenerateTriangles, 0, `${mesh.name} degenerate triangles`);
  assert.ok(result.triangles > 0);
  return result;
}

test('box primitive is watertight and manifold', () => {
  const result = expectClosed(createBox([10, 10, 10]));
  assert.equal(result.triangles, 12);
  assert.ok(Math.abs(Math.abs(result.signedVolume) - 1000) < 1e-4);
});

test('stepped gauge profile has eight exact datum levels and triangulates deterministically', () => {
  const polygon = gaugeProfile();
  assert.equal(polygon.length, 18);
  assert.deepEqual(polygon[0], [0, 0]);
  assert.deepEqual(polygon[1], [96, 0]);
  assert.deepEqual(polygon[2], [96, 12]);
  assert.deepEqual(polygon.at(-1), [0, 2]);
  const triangles = triangulatePolygon(polygon);
  assert.equal(triangles.length, polygon.length - 2);
  const result = expectClosed(createPrismXZ(polygon, -16, 16));
  assert.ok(Math.abs(result.signedVolume) > 10000);
  assert.deepEqual(result.bounds.size.map((v) => Math.round(v * 1000) / 1000), [96, 32, 12]);
});

test('split runner cheek outlines are simple opposed tapered polygons', () => {
  const outlines = runnerCheekOutlines();
  assert.equal(outlines.lower.length, 4);
  assert.equal(outlines.upper.length, 4);
  assert.notEqual(Math.sign(signedAreaXY(outlines.lower)), 0);
  assert.notEqual(Math.sign(signedAreaXY(outlines.upper)), 0);
  for (const outline of [outlines.lower, outlines.upper]) {
    assert.equal(triangulatePolygon(outline).length, 2);
    expectClosed(createPrismXY(outline, 0, 7.6));
  }
});

test('composite featherboard mesh is watertight after deterministic merge', () => {
  const result = expectClosed(buildFeatherboard());
  assert.equal(result.nonmanifoldEdges, 0);
  assert.ok(result.bounds.size[0] <= 70.01);
  assert.ok(result.bounds.size[1] <= 60.01);
  assert.ok(result.bounds.size[2] <= 12.01);
});

test('binary STL round trip preserves closed featherboard topology', () => {
  const mesh = buildFeatherboard();
  const stl = meshToBinarySTL(mesh);
  assert.equal(stl.length, 84 + mesh.triangles.length * 50);
  const parsed = binarySTLToMesh(stl, 'roundtrip');
  assert.equal(parsed.triangles.length, mesh.triangles.length);
  expectClosed(parsed);
});
