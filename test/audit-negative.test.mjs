import test from 'node:test';
import assert from 'node:assert/strict';
import { auditDesign } from '../src/audit.mjs';
import { DEFAULT_PARAMS } from '../src/params.mjs';

function mutableParams() {
  return JSON.parse(JSON.stringify(DEFAULT_PARAMS));
}
function failingIds(report) {
  return new Set(report.checks.filter((c) => !c.pass).map((c) => c.id));
}

test('audit rejects runner with inadequate miter-slot clearance', () => {
  const params = mutableParams();
  params.runner.widthRest = 18.8;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('runner-slot-clearance'));
  assert.ok(ids.has('runner-body-channel-clearance'));
});

test('audit rejects structural finger thinner than configured FDM minimum', () => {
  const params = mutableParams();
  params.feather.fingerThickness = 2.0;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('minimum-structural-wall'));
});

test('audit rejects excessive cantilever surface strain', () => {
  const params = mutableParams();
  params.feather.designDeflection = 15;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('cantilever-max-surface-strain'));
});

test('audit rejects fused or undersized finger separation gaps', () => {
  const params = mutableParams();
  params.feather.fingerGap = 0.2;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('finger-gap-clearance'));
});

test('audit rejects wedge with insufficient expansion capacity', () => {
  const params = mutableParams();
  params.wedge.wideWidth = 7;
  const report = auditDesign(params, new Map());
  assert.equal(report.pass, false);
  assert.ok(failingIds(report).has('wedge-expansion-margin'));
});

test('audit rejects runner channel narrower than the runner', () => {
  const params = mutableParams();
  params.feather.channelWidth = 18;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('parameters-valid'));
  assert.ok(ids.has('runner-body-channel-clearance'));
});

test('audit rejects finger roots that obstruct the runner channel', () => {
  const params = mutableParams();
  params.feather.fingerRootX = 12;
  params.feather.fingerFreeStartX = 16;
  params.feather.fingerRootCenterZ = 8;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('parameters-valid'));
  assert.ok(ids.has('runner-channel-unobstructed'));
});

test('audit rejects hardware dependence or missing STL set', () => {
  const params = mutableParams();
  params.mechanism.hardwareFree = false;
  const report = auditDesign(params, new Map());
  const ids = failingIds(report);
  assert.equal(report.pass, false);
  assert.ok(ids.has('hardware-free'));
  assert.ok(ids.has('required-stl-files'));
});
