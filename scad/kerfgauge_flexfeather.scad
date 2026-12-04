part = "assembly";
printer_bed_x = 180;
printer_bed_y = 180;
min_wall = 2.4;
min_clearance = 0.35;

gauge_steps = [2, 3, 4, 5, 6, 8, 10, 12];
gauge_tread_depth = 12;
gauge_width = 32;

feather_body_width = 60;
feather_heel_length = 22;
feather_base_height = 12;
feather_channel_width = 19;
feather_channel_height = 8;
feather_top_bridge_thickness = 4;
finger_count = 8;
finger_width = 4.4;
finger_gap = 2;
finger_root_x = 22;
finger_free_start_x = 22;
finger_tip_x = 70;
finger_root_center_z = 9.4;
finger_tip_center_z = 2.7;
finger_thickness = 2.8;
finger_design_deflection = 8;

runner_slot_width_nominal = 19.05;
runner_length = 92;
runner_width_rest = 18.3;
runner_height = 7.6;
runner_bridge_length = 7;
runner_cheek_start_x = 6;
runner_root_gap = 1.4;
runner_mouth_gap = 6.8;

wedge_length = 74;
wedge_height = 7.2;
wedge_narrow_width = 3;
wedge_wide_width = 8.2;
wedge_handle_length = 8;
wedge_handle_width = 12;
wedge_handle_height = 12;

$fn = 64;

module setup_gauge_block() {
  d = gauge_tread_depth;
  s = gauge_steps;
  translate([0, gauge_width, 0])
    rotate([90, 0, 0])
      linear_extrude(height=gauge_width)
        polygon([
          [0,0], [8*d,0], [8*d,s[7]], [7*d,s[7]], [7*d,s[6]],
          [6*d,s[6]], [6*d,s[5]], [5*d,s[5]], [5*d,s[4]],
          [4*d,s[4]], [4*d,s[3]], [3*d,s[3]], [3*d,s[2]],
          [2*d,s[2]], [2*d,s[1]], [1*d,s[1]], [1*d,s[0]], [0,s[0]]
        ]);
}

module finger_profile_extrusion(width) {
  half = finger_thickness/2;
  rotate([90, 0, 0])
    linear_extrude(height=width)
      polygon([
        [finger_root_x, finger_root_center_z-half],
        [finger_tip_x, finger_tip_center_z-half],
        [finger_tip_x, finger_tip_center_z+half],
        [finger_root_x, finger_root_center_z+half]
      ]);
}

module flex_featherboard() {
  side_rail_width = (feather_body_width-feather_channel_width)/2;
  side_rail_center_y = feather_channel_width/2 + side_rail_width/2;
  span = finger_count*finger_width + (finger_count-1)*finger_gap;
  union() {
    for (side=[-1,1])
      translate([0, side*side_rail_center_y-side_rail_width/2, 0])
        cube([feather_heel_length, side_rail_width, feather_base_height]);
    translate([0, -(feather_channel_width+0.8)/2, feather_channel_height])
      cube([feather_heel_length, feather_channel_width+0.8, feather_top_bridge_thickness]);
    for (i=[0:finger_count-1]) {
      y0 = -span/2 + i*(finger_width+finger_gap);
      translate([0, y0+finger_width, 0]) finger_profile_extrusion(finger_width);
    }
  }
}

module split_miter_runner() {
  outer = runner_width_rest/2;
  root = runner_root_gap/2;
  mouth = runner_mouth_gap/2;
  union() {
    linear_extrude(height=runner_height)
      polygon([
        [runner_cheek_start_x,-outer], [runner_length,-outer],
        [runner_length,-mouth], [runner_cheek_start_x,-root]
      ]);
    linear_extrude(height=runner_height)
      polygon([
        [runner_cheek_start_x,root], [runner_length,mouth],
        [runner_length,outer], [runner_cheek_start_x,outer]
      ]);
    translate([0, -outer, 0]) cube([runner_bridge_length, runner_width_rest, runner_height]);
  }
}

module expansion_wedge_key() {
  union() {
    linear_extrude(height=wedge_height)
      polygon([
        [0,-wedge_narrow_width/2], [wedge_length,-wedge_wide_width/2],
        [wedge_length,wedge_wide_width/2], [0,wedge_narrow_width/2]
      ]);
    translate([wedge_length-0.2, -wedge_handle_width/2, 0])
      cube([wedge_handle_length, wedge_handle_width, wedge_handle_height]);
  }
}

module assembly() {
  color("#e0aa45") setup_gauge_block();
  color("#5c9bd6") translate([0, 64, 0]) flex_featherboard();
  color("#74ad67") translate([0, -42, 0]) split_miter_runner();
  color("#c95d50") translate([0, -66, 0]) expansion_wedge_key();
}

if (part == "setup_gauge_block") setup_gauge_block();
else if (part == "flex_featherboard") flex_featherboard();
else if (part == "split_miter_runner") split_miter_runner();
else if (part == "expansion_wedge_key") expansion_wedge_key();
else assembly();
