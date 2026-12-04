import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAllParts, featherFingerProfile, runnerCheekOutlines, wedgeOutline } from './parts.mjs';
import {
  DEFAULT_PARAMS,
  fingerFreeLength,
  fingerMaxStrainPercent,
  fingerMomentOfInertia,
  fingerSideMargin,
  fingerSlopeAngleDegrees,
  fingerStiffnessByMaterial,
  gaugeProfile,
  minimumStructuralWall,
  runnerChannelClearancePerSide,
  runnerChannelVerticalClearance,
  runnerSlotClearancePerSide,
  validateParams,
  wedgeExpansionCapacity,
  wedgeExpansionMargin
} from './params.mjs';
import { analyzeMesh } from './geometry.mjs';
import { meshToBinarySTL, sha256 } from './stl.mjs';

export function generate(outputDir, params = DEFAULT_PARAMS) {
  const errors = validateParams(params);
  if (errors.length) throw new Error(`Invalid parameters:\n${errors.join('\n')}`);
  mkdirSync(outputDir, { recursive: true });
  const parts = buildAllParts(params);
  const entries = [];
  for (const [file, mesh] of parts) {
    const stl = meshToBinarySTL(mesh);
    writeFileSync(join(outputDir, file), stl);
    const analysis = analyzeMesh(mesh);
    entries.push({
      file,
      bytes: stl.length,
      sha256: sha256(stl),
      triangles: analysis.triangles,
      vertices: analysis.vertices,
      bounds: analysis.bounds
    });
  }
  const manifest = {
    schemaVersion: params.schemaVersion,
    generatedBy: 'KerfGauge & FlexFeather pure-Node generator',
    units: params.units,
    deterministic: true,
    parameters: params,
    derived: {
      runnerSlotClearancePerSide: runnerSlotClearancePerSide(params),
      runnerChannelClearancePerSide: runnerChannelClearancePerSide(params),
      runnerChannelVerticalClearance: runnerChannelVerticalClearance(params),
      fingerFreeLength: fingerFreeLength(params),
      fingerSlopeAngleDegrees: fingerSlopeAngleDegrees(params),
      fingerSideMargin: fingerSideMargin(params),
      fingerMomentOfInertia: fingerMomentOfInertia(params),
      fingerMaxStrainPercent: fingerMaxStrainPercent(params),
      fingerStiffnessByMaterial: fingerStiffnessByMaterial(params),
      wedgeExpansionCapacity: wedgeExpansionCapacity(params),
      wedgeExpansionMargin: wedgeExpansionMargin(params),
      minimumStructuralWall: minimumStructuralWall(params),
      gaugeProfile: gaugeProfile(params),
      featherFingerProfile: featherFingerProfile(params),
      runnerCheekOutlines: runnerCheekOutlines(params),
      wedgeOutline: wedgeOutline(params)
    },
    parts: entries
  };
  writeFileSync(join(outputDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedDirectly) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const outputDir = process.argv[2] ?? join(root, 'dist');
  const manifest = generate(outputDir);
  console.log(`Generated ${manifest.parts.length} STL parts in ${outputDir}`);
  for (const part of manifest.parts) console.log(`${part.file}: ${part.triangles} triangles, sha256 ${part.sha256}`);
}
