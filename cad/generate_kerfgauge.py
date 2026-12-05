#!/usr/bin/env python3
"""Deterministic KerfGauge/FlexFeather manifold3d generator."""

import argparse
import hashlib
import json
import math
import struct
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, FillRule, Manifold, OpType
import trimesh
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]

PARAMS = {
    "schemaVersion": 2,
    "units": "mm",
    "product": "KerfGauge & FlexFeather",
    "printer": {"nozzleDiameter": 0.4, "layerHeight": 0.2, "minWallThickness": 2.4, "minClearance": 0.35, "bedX": 180.0, "bedY": 180.0},
    "gauge": {"steps": [2.0, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0], "treadDepth": 12.0, "width": 32.0},
    "feather": {
        "bodyWidth": 60.0,
        "heelLength": 22.0,
        "baseHeight": 12.0,
        "channelStartX": 3.0,
        "channelEndX": 23.0,
        "channelOpeningWidth": 15.6,
        "channelMaximumWidth": 19.0,
        "channelShoulderZ": 4.0,
        "channelTopZ": 8.2,
        "fingerCount": 8,
        "fingerWidth": 4.4,
        "fingerGap": 2.0,
        "fingerRootX": 21.2,
        "fingerFreeStartX": 22.0,
        "fingerTipX": 70.0,
        "fingerBottomZ": 9.2,
        "fingerThickness": 2.8,
        "designDeflection": 8.0,
        "maxStrainPercent": 2.0,
        "materials": {"PLA": {"modulus": 3500.0}, "PETG": {"modulus": 2100.0}},
    },
    "runner": {
        "slotWidthNominal": 19.05,
        "length": 92.0,
        "maximumWidthRest": 18.3,
        "bottomWidthRest": 14.9,
        "height": 7.6,
        "shoulderZ": 4.0,
        "bridgeLength": 7.0,
        "cheekStartX": 6.0,
        "rootGap": 1.4,
        "mouthGap": 6.8,
        "minimumExpansionMargin": 0.3,
    },
    "wedge": {
        "length": 74.0,
        "height": 7.2,
        "narrowWidth": 3.0,
        "wideWidth": 8.2,
        "handleLength": 8.0,
        "handleWidth": 12.0,
        "handleHeight": 12.0,
        "insertionClearanceDepthMm": 45.0,
    },
    "mechanism": {"hardwareFree": True, "zeroHardware": True},
    "mesh": {"circleSegments": 64},
}

def close_loop(points):
    out = [tuple(float(v) for v in p) for p in points]
    if out[0] != out[-1]:
        out.append(out[0])
    return out


def signed_area(points):
    loop = close_loop(points)
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(loop, loop[1:])) / 2.0


def positive_loop(points):
    loop = close_loop(points)
    if signed_area(loop) < 0.0:
        loop = close_loop(list(reversed(loop)))
    return loop


def section(points, label):
    cs = CrossSection([positive_loop(points)], FillRule.Positive)
    if cs.is_empty() or cs.area() <= 0.0:
        raise RuntimeError(label + " produced an empty cross-section")
    return cs


def require_solid(solid, label):
    if solid.is_empty() or str(solid.status()) != "Error.NoError" or solid.volume() <= 0.0:
        raise RuntimeError("%s: %s volume=%s" % (label, solid.status(), solid.volume()))
    return solid


def add_all(parts, label):
    return require_solid(Manifold.batch_boolean(parts, OpType.Add), label)


def subtract_all(base, cutters, label):
    return require_solid(Manifold.batch_boolean([base] + cutters, OpType.Subtract), label)


def intersect(a, b, label):
    result = Manifold.batch_boolean([a, b], OpType.Intersect)
    if str(result.status()) != "Error.NoError":
        raise RuntimeError("%s: intersection status %s" % (label, result.status()))
    return result


def box(size, lower):
    return Manifold.cube(tuple(float(v) for v in size), False).translate(tuple(float(v) for v in lower))


def extrude_xy(points, z0, z1, label):
    solid = Manifold.extrude(section(points, label), float(z1) - float(z0)).translate((0.0, 0.0, float(z0)))
    return require_solid(solid, label)


def extrude_xz(points, y0, y1, label):
    matrix = np.array(((1, 0, 0, 0), (0, 0, -1, y1), (0, 1, 0, 0)), dtype=float)
    solid = Manifold.extrude(section(points, label), float(y1) - float(y0)).transform(matrix)
    return require_solid(solid, label)


def extrude_yz_along_x(points, x0, x1, label):
    # CrossSection axes are Y/Z; the extrusion axis is mapped cyclically to +X.
    matrix = np.array(((0, 0, 1, x0), (1, 0, 0, 0), (0, 1, 0, 0)), dtype=float)
    solid = Manifold.extrude(section(points, label), float(x1) - float(x0)).transform(matrix)
    return require_solid(solid, label)


def normalize_to_print_bed(solid):
    bbox = solid.bounding_box()
    return solid.translate((-float(bbox[0]), -float(bbox[1]), -float(bbox[2])))



def gauge_total_length(params=PARAMS):
    return len(params["gauge"]["steps"]) * params["gauge"]["treadDepth"]


def gauge_profile(params=PARAMS):
    d = params["gauge"]["treadDepth"]
    points = [(0.0, 0.0), (gauge_total_length(params), 0.0)]
    steps = params["gauge"]["steps"]
    for i in range(len(steps) - 1, -1, -1):
        h = steps[i]
        x0 = i * d
        x1 = (i + 1) * d
        if i == len(steps) - 1:
            points.append((x1, h))
        points.append((x0, h))
        if i > 0:
            points.append((x0, steps[i - 1]))
    return points


def build_setup_gauge_use(params=PARAMS):
    width = params["gauge"]["width"]
    return extrude_xz(gauge_profile(params), -width / 2.0, width / 2.0, "stepped setup gauge")


def finger_span(params=PARAMS):
    f = params["feather"]
    return f["fingerCount"] * f["fingerWidth"] + (f["fingerCount"] - 1) * f["fingerGap"]


def channel_profile(params=PARAMS):
    f = params["feather"]
    center = f["bodyWidth"] / 2.0
    opening = f["channelOpeningWidth"] / 2.0
    maximum = f["channelMaximumWidth"] / 2.0
    zs = f["channelShoulderZ"]
    zt = f["channelTopZ"]
    # Dovetail-like retention channel in use coordinates: narrow at the underside,
    # wider above the shoulder, with 0.35 mm clearance around the matching runner.
    return [
        (center - opening, 0.0),
        (center + opening, 0.0),
        (center + maximum, zs),
        (center + maximum, zt),
        (center - maximum, zt),
        (center - maximum, zs),
    ]


def build_featherboard_use(params=PARAMS):
    f = params["feather"]
    pieces = [box((f["heelLength"], f["bodyWidth"], f["baseHeight"]), (0.0, 0.0, 0.0))]
    span = finger_span(params)
    y = (f["bodyWidth"] - span) / 2.0
    finger_top = f["fingerBottomZ"] + f["fingerThickness"]
    for index in range(f["fingerCount"]):
        pieces.append(box(
            (f["fingerTipX"] - f["fingerRootX"], f["fingerWidth"], f["fingerThickness"]),
            (f["fingerRootX"], y, f["fingerBottomZ"]),
        ))
        y += f["fingerWidth"] + f["fingerGap"]
    union = add_all(pieces, "flat compliant feather finger union")
    cutter = extrude_yz_along_x(
        channel_profile(params),
        f["channelStartX"],
        f["channelEndX"],
        "positive-retention runner channel cutter",
    )
    return subtract_all(union, [cutter], "featherboard dovetail runner channel")


def feather_use_to_print(solid, params=PARAMS):
    # Invert the use-oriented body. The flat finger top planes and the continuous heel
    # top plane become one connected first layer, while the dovetail runner channel opens upward.
    return normalize_to_print_bed(solid.rotate((180.0, 0.0, 0.0)))


def runner_profile(params=PARAMS):
    r = params["runner"]
    bottom = r["bottomWidthRest"] / 2.0
    outer = r["maximumWidthRest"] / 2.0
    return [
        (-bottom, 0.0),
        (bottom, 0.0),
        (outer, r["shoulderZ"]),
        (outer, r["height"]),
        (-outer, r["height"]),
        (-outer, r["shoulderZ"]),
    ]


def runner_cheek_outlines(params=PARAMS):
    r = params["runner"]
    outer = r["maximumWidthRest"] / 2.0
    root = r["rootGap"] / 2.0
    mouth = r["mouthGap"] / 2.0
    return {
        "lower": [(r["cheekStartX"], -outer), (r["length"], -outer), (r["length"], -mouth), (r["cheekStartX"], -root)],
        "upper": [(r["cheekStartX"], root), (r["length"], mouth), (r["length"], outer), (r["cheekStartX"], outer)],
    }


def build_runner_use(params=PARAMS):
    r = params["runner"]
    blank = extrude_yz_along_x(runner_profile(params), 0.0, r["length"], "dovetail runner blank")
    root = r["rootGap"] / 2.0
    mouth = r["mouthGap"] / 2.0
    gap_outline = [
        (r["cheekStartX"], -root),
        (r["length"] + 0.2, -mouth),
        (r["length"] + 0.2, mouth),
        (r["cheekStartX"], root),
    ]
    gap = extrude_xy(gap_outline, -0.2, r["height"] + 0.2, "tapered central runner split")
    return subtract_all(blank, [gap], "split expanding runner boolean subtraction")


def runner_use_to_print(solid):
    # Wide retaining shoulders go on the bed; the runner narrows upward, so the
    # positive-retention dovetail profile prints without support or down-facing ledges.
    return normalize_to_print_bed(solid.rotate((180.0, 0.0, 0.0)))


def wedge_outline(params=PARAMS):
    w = params["wedge"]
    return [(0.0, -w["narrowWidth"] / 2.0), (w["length"], -w["wideWidth"] / 2.0), (w["length"], w["wideWidth"] / 2.0), (0.0, w["narrowWidth"] / 2.0)]


def build_wedge_use(params=PARAMS):
    w = params["wedge"]
    # Extrude the unified key+handle footprint once, then cut the key portion down.
    # The flared handle is a real positive shoulder rather than a friction-only end.
    handle_half = w["handleWidth"] / 2.0
    wide_half = w["wideWidth"] / 2.0
    footprint = [
        (0.0, -w["narrowWidth"] / 2.0),
        (w["length"], -wide_half),
        (w["length"], -handle_half),
        (w["length"] + w["handleLength"], -handle_half),
        (w["length"] + w["handleLength"], handle_half),
        (w["length"], handle_half),
        (w["length"], wide_half),
        (0.0, w["narrowWidth"] / 2.0),
    ]
    full = extrude_xy(footprint, 0.0, w["handleHeight"], "unified expansion key footprint")
    key_height_cut = box(
        (w["length"] + 0.1, max(w["handleWidth"], w["wideWidth"]) + 2.0, w["handleHeight"] - w["height"] + 0.2),
        (-0.1, -max(w["handleWidth"], w["wideWidth"]) / 2.0 - 1.0, w["height"]),
    )
    return subtract_all(full, [key_height_cut], "expansion wedge key height transition")


def finger_free_length(params=PARAMS):
    return params["feather"]["fingerTipX"] - params["feather"]["fingerFreeStartX"]


def finger_moment_of_inertia(params=PARAMS):
    f = params["feather"]
    return f["fingerWidth"] * f["fingerThickness"] ** 3 / 12.0


def finger_max_strain_percent(params=PARAMS):
    f = params["feather"]
    length = finger_free_length(params)
    return 100.0 * 3.0 * f["fingerThickness"] * f["designDeflection"] / (2.0 * length ** 2)


def finger_stiffness(params=PARAMS):
    length = finger_free_length(params)
    inertia = finger_moment_of_inertia(params)
    return {
        material: 3.0 * data["modulus"] * inertia / length ** 3
        for material, data in params["feather"]["materials"].items()
    }


def runner_split_gap_width(x, params=PARAMS):
    r = params["runner"]
    span = r["length"] - r["cheekStartX"]
    return r["rootGap"] + (r["mouthGap"] - r["rootGap"]) * (x - r["cheekStartX"]) / span


def wedge_width_at(u, params=PARAMS):
    w = params["wedge"]
    return w["narrowWidth"] + (w["wideWidth"] - w["narrowWidth"]) * u / w["length"]


def wedge_clearance_tip_x(params=PARAMS):
    return params["runner"]["length"] - params["wedge"]["insertionClearanceDepthMm"]


def wedge_insertion_sweep(params=PARAMS, depth_step_mm=0.25, station_step_mm=0.02):
    r = params["runner"]
    w = params["wedge"]
    travel = w["insertionClearanceDepthMm"]
    depth_steps = int(round(travel / depth_step_mm))
    station_steps = int(round((r["length"] - r["cheekStartX"]) / station_step_mm))
    minimum = float("inf")
    minimum_at = None
    sample_count = 0
    collision_count = 0
    for depth_index in range(depth_steps + 1):
        depth = depth_index * depth_step_mm
        tip_x = r["length"] - depth
        for station_index in range(station_steps + 1):
            x = r["cheekStartX"] + station_index * station_step_mm
            wedge_u = x - tip_x
            if wedge_u < -1e-9 or wedge_u > w["length"] + 1e-9:
                continue
            clearance = (runner_split_gap_width(x, params) - wedge_width_at(wedge_u, params)) / 2.0
            sample_count += 1
            if clearance < minimum:
                minimum = clearance
                minimum_at = {
                    "insertionDepthMm": depth,
                    "runnerStationXmm": x,
                    "wedgeStationUmm": wedge_u,
                    "perSideClearanceMm": clearance,
                }
            if clearance < -1e-9:
                collision_count += 1
    result = {
        "insertionClearanceDepthMm": travel,
        "finalTipXInRunnerMm": wedge_clearance_tip_x(params),
        "depthStepMm": depth_step_mm,
        "stationStepMm": station_step_mm,
        "sampleCount": sample_count,
        "collisionCount": collision_count,
        "minimumClearanceMm": minimum,
        "minimumClearanceAt": minimum_at,
        "requiredMinimumClearanceMm": 0.25,
        "targetMaximumMinimumClearanceMm": 0.35,
    }
    if collision_count != 0 or not (0.25 <= minimum <= 0.35):
        raise RuntimeError("wedge insertion sweep failed: " + json.dumps(canonical(result), sort_keys=True))
    return result


def wedge_retention_stop(params=PARAMS):
    w = params["wedge"]
    r = params["runner"]
    result = {
        "positiveAxialStop": True,
        "handleWidthMm": w["handleWidth"],
        "runnerMouthGapMm": r["mouthGap"],
        "handleShoulderOverlapPerSideMm": (w["handleWidth"] - r["mouthGap"]) / 2.0,
        "handleFlareBeyondKeyPerSideMm": (w["handleWidth"] - w["wideWidth"]) / 2.0,
        "handleHeightMm": w["handleHeight"],
        "runnerHeightMm": r["height"],
        "handleHeightAboveRunnerMm": w["handleHeight"] - r["height"],
    }
    valid = (
        result["handleShoulderOverlapPerSideMm"] >= params["printer"]["minClearance"]
        and result["handleFlareBeyondKeyPerSideMm"] > 0.0
        and result["handleHeightAboveRunnerMm"] > 0.0
    )
    if not valid:
        raise RuntimeError("wedge positive retention stop is not geometrically positive")
    return result


def assembly_probes(params=PARAMS):
    feather = build_featherboard_use(params)
    runner = build_runner_use(params)
    wedge = build_wedge_use(params)
    center_y = params["feather"]["bodyWidth"] / 2.0
    runner_origin_x = params["feather"]["channelStartX"]
    wedge_tip_x_in_runner = wedge_clearance_tip_x(params)
    runner_world = runner.translate((runner_origin_x, center_y, 0.0))
    wedge_world = wedge.translate((runner_origin_x + wedge_tip_x_in_runner, center_y, 0.0))
    runner_channel_hit = intersect(runner_world, feather, "runner/channel assembly probe")
    wedge_runner_hit = intersect(wedge_world, runner_world, "wedge/runner insertion probe")
    runner_gap = runner_world.min_gap(feather, 5.0)
    wedge_gap = wedge_world.min_gap(runner_world, 5.0)
    if runner_channel_hit.volume() > 1e-7:
        raise RuntimeError("runner intersects featherboard channel in nominal assembly")
    if wedge_runner_hit.volume() > 1e-7:
        raise RuntimeError("insertion-position wedge intersects runner cheeks")
    return [{
        "assembly": "runner-in-positive-retention-channel",
        "intersectionVolumeMm3": runner_channel_hit.volume(),
        "minimumGapMm": runner_gap,
        "runnerOriginMm": [params["feather"]["channelStartX"], center_y, 0.0],
    }, {
        "assembly": "wedge-at-clearance-insertion-position",
        "intersectionVolumeMm3": wedge_runner_hit.volume(),
        "minimumGapMm": wedge_gap,
        "wedgeTipXInRunnerMm": wedge_tip_x_in_runner,
        "insertionDepthMm": params["wedge"]["insertionClearanceDepthMm"],
    }]


def canonical(value):
    if isinstance(value, dict):
        return {k: canonical(value[k]) for k in sorted(value)}
    if isinstance(value, (list, tuple)):
        return [canonical(v) for v in value]
    if isinstance(value, (np.floating, float)):
        rounded = round(float(value), 6)
        return 0.0 if rounded == 0.0 else rounded
    if isinstance(value, (np.integer,)):
        return int(value)
    return value


def write_json(path, data):
    path.write_text(json.dumps(canonical(data), indent=2, allow_nan=False) + "\n")


def mesh_arrays(solid):
    mesh = solid.to_mesh()
    verts = np.ascontiguousarray(mesh.vert_properties[:, :3], dtype=np.float32)
    faces = np.ascontiguousarray(mesh.tri_verts, dtype=np.uint32)
    return verts, faces


def write_stl(path, solid, name):
    verts, faces = mesh_arrays(solid)
    header = name.encode("ascii", "replace")[:79]
    valid_faces = []
    for tri in faces:
        a, b, c = (verts[int(i)] for i in tri)
        norm = float(np.linalg.norm(np.cross(b - a, c - a)))
        if norm > 1e-10:
            valid_faces.append(tri)
    if len(valid_faces) != len(faces):
        # Boolean kernels can emit zero-area bookkeeping slivers along coplanar
        # union seams. They carry no surface or topology and are omitted here;
        # the written STL is still required to pass the strict manifold audit.
        print("omitted %d zero-area boolean seam triangles from %s" % (len(faces) - len(valid_faces), name))
    out = bytearray(header + b"\0" * (80 - len(header)))
    out += struct.pack("<I", len(valid_faces))
    for tri in valid_faces:
        a, b, c = (verts[int(i)] for i in tri)
        n = np.cross(b - a, c - a)
        norm = float(np.linalg.norm(n))
        n = n / norm
        values = []
        for value in list(n) + [coordinate for point in (a, b, c) for coordinate in point]:
            v = float(value)
            values.append(0.0 if abs(v) < 1e-12 else v)
        out += struct.pack("<12fH", *values, 0)
    payload = bytes(out)
    path.write_bytes(payload)
    return hashlib.sha256(payload).hexdigest(), len(payload), len(valid_faces), len(verts)


def signed_area_2d(points):
    return sum(
        x0 * y1 - x1 * y0
        for (x0, y0), (x1, y1) in zip(points, list(points[1:]) + [points[0]])
    ) / 2.0


def first_layer_metrics(mesh, zmin, layer_height):
    slice_z = zmin + min(0.05, layer_height / 4.0)
    section_path = mesh.section(plane_origin=[0.0, 0.0, slice_z], plane_normal=[0.0, 0.0, 1.0])
    if section_path is None or len(section_path.entities) == 0:
        return {"areaMm2": 0.0, "islandCount": 999, "sliceZMm": slice_z}

    loops = []
    for entity in section_path.entities:
        points = section_path.vertices[entity.points][:, :2]
        if len(points) < 4:
            continue
        pts = [(float(x), float(y)) for x, y in points]
        if abs(signed_area_2d(pts)) < 1e-8:
            continue
        loops.append((pts, Polygon(pts)))

    # Trimesh does not guarantee a consistent clockwise/counter-clockwise
    # orientation across all boolean kernels. Classify loops by containment
    # parity instead: even depth is a material outer boundary, odd depth is a hole.
    depths = []
    for index, (pts, poly) in enumerate(loops):
        probe = Point(pts[0])
        depth = 0
        for other_index, (_, other_poly) in enumerate(loops):
            if other_index != index and other_poly.covers(probe):
                depth += 1
        depths.append(depth)
    outers = [pts for (pts, _), depth in zip(loops, depths) if depth % 2 == 0]
    holes = [pts for (pts, _), depth in zip(loops, depths) if depth % 2 == 1]

    material_polygons = []
    hole_polygons = [(Polygon(points), points) for points in holes]
    for outer_points in outers:
        outer_poly = Polygon(outer_points)
        contained = []
        for hole_poly, hole_points in hole_polygons:
            if outer_poly.covers(Point(hole_points[0])):
                contained.append(hole_points)
        poly = Polygon(outer_points, contained)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_empty and poly.area > 1e-8:
            material_polygons.append(poly)

    if not material_polygons:
        return {"areaMm2": 0.0, "islandCount": 999, "sliceZMm": slice_z}
    unioned = unary_union(material_polygons)
    if unioned.geom_type == "Polygon":
        count = 1
        area = float(unioned.area)
    elif unioned.geom_type == "MultiPolygon":
        count = len(unioned.geoms)
        area = float(unioned.area)
    else:
        geoms = [g for g in getattr(unioned, "geoms", []) if g.geom_type in ("Polygon", "MultiPolygon")]
        count = sum(len(g.geoms) if g.geom_type == "MultiPolygon" else 1 for g in geoms)
        area = float(sum(g.area for g in geoms))
    return {"areaMm2": area, "islandCount": count, "sliceZMm": slice_z}


def inspect_printed_stl(path, layer_height):
    mesh = trimesh.load(str(path), force="mesh", process=True)
    if mesh.is_empty:
        raise RuntimeError(path.name + ": empty STL")
    zmin = float(mesh.bounds[0][2])
    normals = mesh.face_normals
    centroids = mesh.triangles_center
    areas = mesh.area_faces
    above_bed = centroids[:, 2] > zmin + 1e-5
    downward = (normals[:, 2] < -1e-6) & above_bed
    horizontal_downward = (normals[:, 2] < -0.999999) & above_bed
    unsupported_overhang = (normals[:, 2] < -(2.0 ** -0.5)) & above_bed
    bed_contact = (normals[:, 2] < -0.999999) & (centroids[:, 2] <= zmin + 1e-5)
    components = mesh.split(only_watertight=False)
    first = first_layer_metrics(mesh, zmin, layer_height)
    return {
        "shellCount": int(len(components)),
        "watertight": bool(mesh.is_watertight),
        "windingConsistent": bool(mesh.is_winding_consistent),
        "volumeMm3": float(mesh.volume),
        "surfaceAreaMm2": float(mesh.area),
        "zMinMm": zmin,
        "downwardFacingAreaAboveBedMm2": float(areas[downward].sum()) if len(areas) else 0.0,
        "unsupportedHorizontalUndersideAreaMm2": float(areas[horizontal_downward].sum()) if len(areas) else 0.0,
        "unsupportedOverhangAreaMm2": float(areas[unsupported_overhang].sum()) if len(areas) else 0.0,
        "bedContactAreaMm2": float(areas[bed_contact].sum()) if len(areas) else 0.0,
        "firstLayerAreaMm2": first["areaMm2"],
        "firstLayerIslandCount": first["islandCount"],
        "firstLayerSliceZMm": first["sliceZMm"],
        "bboxMm": {
            "min": [float(v) for v in mesh.bounds[0]],
            "max": [float(v) for v in mesh.bounds[1]],
            "size": [float(v) for v in (mesh.bounds[1] - mesh.bounds[0])],
        },
    }




def build_parts(params=PARAMS):
    feather = build_featherboard_use(params)
    runner = build_runner_use(params)
    return {
        "setup_gauge_block.stl": {"id": "stepped-metric-setup-gauge", "use": build_setup_gauge_use(params), "print": normalize_to_print_bed(build_setup_gauge_use(params))},
        "flex_featherboard.stl": {"id": "flat-print-positive-retention-flex-featherboard", "use": feather, "print": feather_use_to_print(feather, params)},
        "split_miter_runner.stl": {"id": "split-dovetail-expanding-miter-runner", "use": runner, "print": runner_use_to_print(runner)},
        "expansion_wedge_key.stl": {"id": "tapered-expansion-wedge-key", "use": build_wedge_use(params), "print": normalize_to_print_bed(build_wedge_use(params))},
    }


def validate_print_metrics(file_name, metrics, params=PARAMS):
    problems = []
    if metrics["shellCount"] != 1: problems.append("shellCount != 1")
    if not metrics["watertight"] or not metrics["windingConsistent"]: problems.append("not watertight/winding-consistent")
    if metrics["volumeMm3"] <= 10.0: problems.append("volume too small")
    if abs(metrics["zMinMm"]) > 1e-5: problems.append("zmin is not zero")
    if metrics["unsupportedOverhangAreaMm2"] > 1e-6: problems.append("unsupported over-45-degree overhang area")
    if metrics["unsupportedHorizontalUndersideAreaMm2"] > 1e-6: problems.append("unsupported horizontal underside")
    if metrics["firstLayerIslandCount"] != 1: problems.append("first layer is not one connected island")
    if metrics["bedContactAreaMm2"] <= 1.0: problems.append("insufficient bed contact")
    if metrics["bboxMm"]["size"][0] > params["printer"]["bedX"] or metrics["bboxMm"]["size"][1] > params["printer"]["bedY"]: problems.append("exceeds print bed")
    if problems:
        raise RuntimeError(file_name + " print validation failed: " + ", ".join(problems))


def generate(output_dir, params=PARAMS):
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    parts = build_parts(params)
    probes = assembly_probes(params)
    insertion_sweep = wedge_insertion_sweep(params)
    retention_stop = wedge_retention_stop(params)
    entries = {}
    for file_name in ("setup_gauge_block.stl", "flex_featherboard.stl", "split_miter_runner.stl", "expansion_wedge_key.stl"):
        part = parts[file_name]
        sha, byte_count, triangles, vertices = write_stl(out / file_name, part["print"], part["id"])
        metrics = inspect_printed_stl(out / file_name, params["printer"]["layerHeight"])
        validate_print_metrics(file_name, metrics, params)
        use_bbox = part["use"].bounding_box()
        entries[file_name] = {
            "id": part["id"], "sha256": sha, "bytes": byte_count, "triangles": triangles, "vertices": vertices,
            "useBboxMm": {"min": list(use_bbox[:3]), "max": list(use_bbox[3:]), "size": [use_bbox[i + 3] - use_bbox[i] for i in range(3)]},
            "printMetrics": metrics,
        }

    stiffness = finger_stiffness(params)
    derived = {
        "runnerSlotClearancePerSideMm": (params["runner"]["slotWidthNominal"] - params["runner"]["maximumWidthRest"]) / 2.0,
        "runnerChannelClearancePerSideMm": (params["feather"]["channelMaximumWidth"] - params["runner"]["maximumWidthRest"]) / 2.0,
        "runnerChannelOpeningClearancePerSideMm": (params["feather"]["channelOpeningWidth"] - params["runner"]["bottomWidthRest"]) / 2.0,
        "runnerChannelVerticalClearanceMm": params["feather"]["channelTopZ"] - params["runner"]["height"],
        "positiveRetentionOverlapPerSideMm": (params["runner"]["maximumWidthRest"] - params["feather"]["channelOpeningWidth"]) / 2.0,
        "runnerExpansionCapacityMm": params["runner"]["maximumWidthRest"] + (params["wedge"]["wideWidth"] - params["runner"]["mouthGap"]),
        "runnerExpansionMarginMm": params["runner"]["maximumWidthRest"] + (params["wedge"]["wideWidth"] - params["runner"]["mouthGap"]) - params["runner"]["slotWidthNominal"],
        "wedgeInsertionMinimumClearanceMm": insertion_sweep["minimumClearanceMm"],
        "wedgePositiveStopShoulderPerSideMm": retention_stop["handleShoulderOverlapPerSideMm"],
        "fingerFreeLengthMm": finger_free_length(params),
        "fingerMomentOfInertiaMm4": finger_moment_of_inertia(params),
        "fingerMaxStrainPercent": finger_max_strain_percent(params),
        "fingerStiffnessNPerMm": stiffness,
        "fingerSpanMm": finger_span(params),
        "fingerSideMarginMm": (params["feather"]["bodyWidth"] - finger_span(params)) / 2.0,
        "gaugeProfile": gauge_profile(params),
        "runnerProfileYzMm": runner_profile(params),
        "runnerCheekOutlinesMm": runner_cheek_outlines(params),
        "wedgeOutlineMm": wedge_outline(params),
    }
    dimensions = {
        "schema": "kerfgauge-flexfeather-dimensions/v2",
        "units": "mm",
        "coordinateSystem": "right-handed millimetres; printable STL orientation has +Z upward and zmin=0",
        "generator": {"script": "cad/generate_kerfgauge.py", "geometryKernel": "manifold3d boolean union/subtraction", "deterministic": True},
        "parameters": params,
        "derived": derived,
        "assembly": {
            "runnerInChannel": True,
            "wedgeInRunnerAtInsertionPosition": True,
            "positiveRetention": "dovetail runner shoulders are 1.35 mm per side wider than the channel mouth; the closed x=3 mm channel end is the positive longitudinal stop; the flared wedge handle is the positive over-insertion stop",
            "probes": probes,
            "wedgeInsertionSweep": insertion_sweep,
            "wedgeRetentionStop": retention_stop,
        },
        "printContract": {
            "singleShell": True,
            "watertightManifold": True,
            "zMinMm": 0.0,
            "unsupportedHorizontalUndersideAreaMm2": 0.0,
            "unsupportedOverhangAreaMm2": 0.0,
            "firstLayerIslandCount": 1,
            "supportMaterialRequired": False,
            "featherboardPrintOrientation": "inverted from use orientation; every finger top plane is part of the connected z=0 first layer",
        },
        "parts": entries,
        "artifacts": {name: data["sha256"] for name, data in entries.items()},
    }
    manifest = {
        "schemaVersion": params["schemaVersion"],
        "generatedBy": "KerfGauge & FlexFeather manifold3d boolean generator",
        "units": params["units"],
        "deterministic": True,
        "parameters": params,
        "derived": derived,
        "parts": [{"file": file_name, "bytes": data["bytes"], "sha256": data["sha256"], "triangles": data["triangles"], "vertices": data["vertices"], "bounds": data["printMetrics"]["bboxMm"]} for file_name, data in entries.items()],
    }
    write_json(out / "dimensions.json", dimensions)
    write_json(out / "manifest.json", manifest)
    print("generated %d boolean single-shell STL parts in %s" % (len(entries), out))
    for file_name, data in entries.items():
        print("%s: %d triangles, sha256 %s" % (file_name, data["triangles"], data["sha256"]))
    return dimensions


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default=str(ROOT / "dist"))
    args = parser.parse_args()
    generate(args.output_dir)


if __name__ == "__main__":
    main()
