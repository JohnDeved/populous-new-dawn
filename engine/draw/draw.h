// What the engine tells the picture: light on the ground, the camera on the globe.
#pragma once
#include "records/land.h"

extern "C" {
  void shade_cell(PackedCell cell);
  /** Light of the cells around a place, and new pictures for them. */
  void update_cell_shading(PackedCell cell, i16 radius);
  void request_minimap_land_repaint();
  void rebuild_globe_tile(PackedCell cell);
  void set_star_camera(const MapPoint *camera);
  void add_footprints(const Object *person);
}
