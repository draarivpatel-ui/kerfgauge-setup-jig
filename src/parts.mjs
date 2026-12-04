// Printable-part registry for KerfGauge & FlexFeather. Geometry construction lives only in cad/generate_kerfgauge.py;
// there is intentionally no append-only JavaScript mesh composer here.
export const PRINT_PARTS = Object.freeze(['setup_gauge_block.stl','flex_featherboard.stl','split_miter_runner.stl','expansion_wedge_key.stl']);
export const PRINT_ORIENTATION_CONTRACT = Object.freeze({
  zMinMm: 0,
  unsupportedHorizontalUndersideAreaMm2: 0,
  unsupportedOverhangAreaMm2: 0,
  firstLayerIslandCount: 1
});
