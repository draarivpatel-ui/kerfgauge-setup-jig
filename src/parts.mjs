import {
  combineMeshes,
  createBox,
  createPrismXY,
  createPrismXZ
} from './geometry.mjs';
import {
  DEFAULT_PARAMS,
  fingerSpan,
  gaugeProfile
} from './params.mjs';

export function featherFingerProfile(params = DEFAULT_PARAMS) {
  const f = params.feather;
  const half = f.fingerThickness / 2;
  return [
    [f.fingerRootX, f.fingerRootCenterZ - half],
    [f.fingerTipX, f.fingerTipCenterZ - half],
    [f.fingerTipX, f.fingerTipCenterZ + half],
    [f.fingerRootX, f.fingerRootCenterZ + half]
  ];
}

export function buildSetupGauge(params = DEFAULT_PARAMS) {
  const g = params.gauge;
  return createPrismXZ(
    gaugeProfile(params),
    -g.width / 2,
    g.width / 2,
    [0, 0, 0],
    [0, 0, 0],
    'stepped-metric-setup-gauge'
  );
}

export function buildFeatherboard(params = DEFAULT_PARAMS) {
  const f = params.feather;
  const pieces = [];
  const sideRailWidth = (f.bodyWidth - f.channelWidth) / 2;
  const sideRailCenterY = f.channelWidth / 2 + sideRailWidth / 2;

  for (const side of [-1, 1]) {
    pieces.push(createBox(
      [f.heelLength, sideRailWidth, f.baseHeight],
      [f.heelLength / 2, side * sideRailCenterY, f.baseHeight / 2],
      [0, 0, 0],
      'heel-side-rail'
    ));
  }

  pieces.push(createBox(
    [f.heelLength, f.channelWidth + 0.8, f.topBridgeThickness],
    [f.heelLength / 2, 0, f.channelHeight + f.topBridgeThickness / 2],
    [0, 0, 0],
    'runner-channel-top-bridge'
  ));

  const profile = featherFingerProfile(params);
  const span = fingerSpan(params);
  let y = -span / 2;
  for (let i = 0; i < f.fingerCount; i++) {
    const y0 = y;
    const y1 = y + f.fingerWidth;
    pieces.push(createPrismXZ(
      profile,
      y0,
      y1,
      [0, 0, 0],
      [0, 0, 0],
      `compliant-finger-${i + 1}`
    ));
    y = y1 + f.fingerGap;
  }

  return combineMeshes('flex-featherboard', pieces, params.mesh.keyPrecision);
}

export function runnerCheekOutlines(params = DEFAULT_PARAMS) {
  const r = params.runner;
  const outer = r.widthRest / 2;
  const rootGap = r.rootGap / 2;
  const mouthGap = r.mouthGap / 2;
  return {
    lower: [
      [r.cheekStartX, -outer],
      [r.length, -outer],
      [r.length, -mouthGap],
      [r.cheekStartX, -rootGap]
    ],
    upper: [
      [r.cheekStartX, rootGap],
      [r.length, mouthGap],
      [r.length, outer],
      [r.cheekStartX, outer]
    ]
  };
}

export function buildSplitMiterRunner(params = DEFAULT_PARAMS) {
  const r = params.runner;
  const outlines = runnerCheekOutlines(params);
  const pieces = [];
  pieces.push(createPrismXY(outlines.lower, 0, r.height, [0, 0, 0], [0, 0, 0], 'lower-split-runner-cheek'));
  pieces.push(createPrismXY(outlines.upper, 0, r.height, [0, 0, 0], [0, 0, 0], 'upper-split-runner-cheek'));
  pieces.push(createBox(
    [r.bridgeLength, r.widthRest, r.height],
    [r.bridgeLength / 2, 0, r.height / 2],
    [0, 0, 0],
    'runner-root-bridge'
  ));
  return combineMeshes('split-expanding-miter-runner', pieces, params.mesh.keyPrecision);
}

export function wedgeOutline(params = DEFAULT_PARAMS) {
  const w = params.wedge;
  return [
    [0, -w.narrowWidth / 2],
    [w.length, -w.wideWidth / 2],
    [w.length, w.wideWidth / 2],
    [0, w.narrowWidth / 2]
  ];
}

export function buildExpansionWedge(params = DEFAULT_PARAMS) {
  const w = params.wedge;
  const pieces = [];
  pieces.push(createPrismXY(wedgeOutline(params), 0, w.height, [0, 0, 0], [0, 0, 0], 'tapered-expansion-wedge-key'));
  pieces.push(createBox(
    [w.handleLength, w.handleWidth, w.handleHeight],
    [w.length + w.handleLength / 2 - 0.2, 0, w.handleHeight / 2],
    [0, 0, 0],
    'wedge-pull-handle'
  ));
  return combineMeshes('expansion-wedge-key', pieces, params.mesh.keyPrecision);
}

export function buildAllParts(params = DEFAULT_PARAMS) {
  const parts = new Map();
  parts.set('setup_gauge_block.stl', buildSetupGauge(params));
  parts.set('flex_featherboard.stl', buildFeatherboard(params));
  parts.set('split_miter_runner.stl', buildSplitMiterRunner(params));
  parts.set('expansion_wedge_key.stl', buildExpansionWedge(params));
  return parts;
}
