const base = {
  schemaVersion: 1,
  units: 'mm',
  product: 'KerfGauge & FlexFeather',
  printer: {
    nozzleDiameter: 0.4,
    layerHeight: 0.2,
    minWallThickness: 2.4,
    minClearance: 0.35,
    bedX: 180,
    bedY: 180
  },
  gauge: {
    steps: [2, 3, 4, 5, 6, 8, 10, 12],
    treadDepth: 12,
    width: 32
  },
  feather: {
    bodyWidth: 60,
    heelLength: 22,
    baseHeight: 12,
    channelWidth: 19,
    channelHeight: 8,
    topBridgeThickness: 4,
    fingerCount: 8,
    fingerWidth: 4.4,
    fingerGap: 2,
    fingerRootX: 22,
    fingerFreeStartX: 22,
    fingerTipX: 70,
    fingerRootCenterZ: 9.4,
    fingerTipCenterZ: 2.7,
    fingerThickness: 2.8,
    designDeflection: 8,
    maxStrainPercent: 2,
    materials: {
      PLA: { modulus: 3500 },
      PETG: { modulus: 2100 }
    }
  },
  runner: {
    slotWidthNominal: 19.05,
    length: 92,
    widthRest: 18.3,
    height: 7.6,
    bridgeLength: 7,
    cheekStartX: 6,
    rootGap: 1.4,
    mouthGap: 6.8,
    minimumExpansionMargin: 0.3
  },
  wedge: {
    length: 74,
    height: 7.2,
    narrowWidth: 3,
    wideWidth: 8.2,
    handleLength: 8,
    handleWidth: 12,
    handleHeight: 12
  },
  mechanism: {
    hardwareFree: true,
    zeroHardware: true
  },
  mesh: {
    keyPrecision: 6
  }
};

export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export const DEFAULT_PARAMS = deepFreeze(structuredClone(base));

export function gaugeTotalLength(params = DEFAULT_PARAMS) {
  return params.gauge.steps.length * params.gauge.treadDepth;
}

export function gaugeProfile(params = DEFAULT_PARAMS) {
  const d = params.gauge.treadDepth;
  const points = [[0, 0], [gaugeTotalLength(params), 0]];
  for (let i = params.gauge.steps.length - 1; i >= 0; i--) {
    const h = params.gauge.steps[i];
    const x0 = i * d;
    const x1 = (i + 1) * d;
    if (i === params.gauge.steps.length - 1) points.push([x1, h]);
    points.push([x0, h]);
    if (i > 0) points.push([x0, params.gauge.steps[i - 1]]);
  }
  return points;
}

export function runnerSlotClearancePerSide(params = DEFAULT_PARAMS) {
  return (params.runner.slotWidthNominal - params.runner.widthRest) / 2;
}

export function runnerChannelClearancePerSide(params = DEFAULT_PARAMS) {
  return (params.feather.channelWidth - params.runner.widthRest) / 2;
}

export function runnerChannelVerticalClearance(params = DEFAULT_PARAMS) {
  return params.feather.channelHeight - params.runner.height;
}

export function fingerSpan(params = DEFAULT_PARAMS) {
  const f = params.feather;
  return f.fingerCount * f.fingerWidth + (f.fingerCount - 1) * f.fingerGap;
}

export function fingerSideMargin(params = DEFAULT_PARAMS) {
  return (params.feather.bodyWidth - fingerSpan(params)) / 2;
}

export function fingerFreeLength(params = DEFAULT_PARAMS) {
  return params.feather.fingerTipX - params.feather.fingerFreeStartX;
}

export function fingerSlopeAngleDegrees(params = DEFAULT_PARAMS) {
  const f = params.feather;
  const run = f.fingerTipX - f.fingerRootX;
  const drop = f.fingerRootCenterZ - f.fingerTipCenterZ;
  return Math.atan2(drop, run) * 180 / Math.PI;
}

export function fingerMomentOfInertia(params = DEFAULT_PARAMS) {
  const f = params.feather;
  return f.fingerWidth * f.fingerThickness ** 3 / 12;
}

export function cantileverStiffness(modulus, length, inertia) {
  return 3 * modulus * inertia / length ** 3;
}

export function cantileverSurfaceStrainPercent(thickness, deflection, length) {
  return 100 * 3 * thickness * deflection / (2 * length ** 2);
}

export function fingerMaxStrainPercent(params = DEFAULT_PARAMS) {
  const f = params.feather;
  return cantileverSurfaceStrainPercent(f.fingerThickness, f.designDeflection, fingerFreeLength(params));
}

export function fingerStiffnessByMaterial(params = DEFAULT_PARAMS) {
  const length = fingerFreeLength(params);
  const inertia = fingerMomentOfInertia(params);
  const out = {};
  for (const [material, data] of Object.entries(params.feather.materials)) {
    out[material] = cantileverStiffness(data.modulus, length, inertia);
  }
  return out;
}

export function wedgeExpansionCapacity(params = DEFAULT_PARAMS) {
  return params.runner.widthRest + (params.wedge.wideWidth - params.runner.mouthGap);
}

export function wedgeExpansionMargin(params = DEFAULT_PARAMS) {
  return wedgeExpansionCapacity(params) - params.runner.slotWidthNominal;
}

export function structuralSections(params = DEFAULT_PARAMS) {
  const f = params.feather;
  const runnerMouthCheekWidth = (params.runner.widthRest - params.runner.mouthGap) / 2;
  const runnerRootCheekWidth = (params.runner.widthRest - params.runner.rootGap) / 2;
  return {
    heelSideRailWidth: (f.bodyWidth - f.channelWidth) / 2,
    heelTopBridgeThickness: f.topBridgeThickness,
    fingerThickness: f.fingerThickness,
    fingerWidth: f.fingerWidth,
    runnerMouthCheekWidth,
    runnerRootCheekWidth,
    runnerHeight: params.runner.height,
    wedgeNarrowWidth: params.wedge.narrowWidth,
    wedgeHeight: params.wedge.height,
    gaugeSideWallWidth: params.gauge.width
  };
}

export function minimumStructuralWall(params = DEFAULT_PARAMS) {
  return Math.min(...Object.values(structuralSections(params)));
}

export function validateParams(params = DEFAULT_PARAMS) {
  const errors = [];
  const positive = (path, value) => {
    if (!(Number.isFinite(value) && value > 0)) errors.push(`${path} must be positive`);
  };
  positive('printer.minWallThickness', params.printer.minWallThickness);
  positive('printer.minClearance', params.printer.minClearance);
  positive('gauge.treadDepth', params.gauge.treadDepth);
  positive('gauge.width', params.gauge.width);
  if (!Array.isArray(params.gauge.steps) || params.gauge.steps.length !== 8) errors.push('gauge.steps must contain exactly eight metric steps');
  for (const [index, step] of (params.gauge.steps || []).entries()) {
    positive(`gauge.steps[${index}]`, step);
    if (index > 0 && step <= params.gauge.steps[index - 1]) errors.push('gauge.steps must be strictly increasing');
  }
  positive('feather.bodyWidth', params.feather.bodyWidth);
  positive('feather.channelWidth', params.feather.channelWidth);
  positive('feather.fingerWidth', params.feather.fingerWidth);
  positive('feather.fingerThickness', params.feather.fingerThickness);
  positive('feather.fingerGap', params.feather.fingerGap);
  if (!Number.isInteger(params.feather.fingerCount) || params.feather.fingerCount < 2) errors.push('feather.fingerCount must be an integer of at least 2');
  if (fingerSpan(params) >= params.feather.bodyWidth) errors.push('finger array must fit within the featherboard body width');
  if (params.feather.fingerRootX > params.feather.fingerFreeStartX) errors.push('finger root must not extend past the free-length start');
  if (params.feather.fingerRootX < params.feather.heelLength) errors.push('finger root must begin at or ahead of the heel front face so the runner channel remains clear');
  if (params.feather.fingerFreeStartX >= params.feather.fingerTipX) errors.push('finger free start must precede the tip');
  positive('runner.widthRest', params.runner.widthRest);
  positive('runner.height', params.runner.height);
  positive('wedge.height', params.wedge.height);
  if (params.runner.widthRest >= params.runner.slotWidthNominal) errors.push('runner.widthRest must be narrower than the nominal miter slot');
  if (params.runner.widthRest >= params.feather.channelWidth) errors.push('runner.widthRest must fit the featherboard channel');
  if (params.runner.height >= params.feather.channelHeight) errors.push('runner.height must fit below the channel roof');
  if (params.wedge.narrowWidth >= params.wedge.wideWidth) errors.push('wedge width must increase along its length');
  if (params.wedge.height >= params.runner.height) errors.push('wedge key must fit inside the runner height');
  if (params.mechanism.hardwareFree !== true || params.mechanism.zeroHardware !== true) errors.push('mechanism must remain hardware-free and zero-hardware');
  return errors;
}
