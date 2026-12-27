// The ground, and searches over cells.
#pragma once
#include "math/math.h"
#include "records/land.h"

struct Object;

extern "C" {
  /** Ground height at a point, on the triangle of the cell that lies under it. */
  i16 calc_point_height(u16 x, u16 y);
  /**
   * Cell number `number` on a square spiral around `centre`. Number 0 is already outside the middle: ring 1 has
   * 8 cells, ring 2 has 16 and so on.
   */
  PackedCell spiral_cell(PackedCell centre, u32 number, SpiralStart start);
  /** Height between the lowest and the highest corner of a cell. */
  i32 terrain_cell_height_range(PackedCell cell);
  /** Where the water lies, 0 to 7 in eighths of a circle, -1 for no coast. */
  i32 shore_direction(const MapPoint *point);
  /** Slide of the ground at a place: x, height, y. */
  void terrain_drift(const Position *place, i16 *velocity);

  i32 calc_distance_toroidal(const MapPoint *a, const MapPoint *b);
  i32 calc_squared_distance_toroidal(const Position *a, const Position *b);
  i32 half_cell_distance_squared(PackedCell a, PackedCell b);

  /** Look at cells ring by ring. 0 when all slots are in use, else give it back with end_cell_search. */
  u8 start_cell_search(SearchType type, u16 angle, u8 first_ring, u8 last_ring);
  /** Place of the next cell, in cells from the middle. 0 at the end. */
  i8 next_search_cell(u8 search, i32 *x, i32 *y);
  void end_cell_search(u8 search);
  /** Height between the corners of the triangle under a point. */
  i32 terrain_triangle_height_range(const MapPoint *point);
  /** Whether a person can stand there. On a coast that depends on the part of the cell. */
  u8 terrain_supports_person(const MapPoint *point);
  /** Whether water or coast lies in a square around a cell. */
  u8 has_non_land(PackedCell cell, i16 radius);
  /** Rectangle between two corners, the shorter way round the world: x, y, width and depth in half cells. */
  void wrapped_cell_rectangle(u32 *rectangle, PackedCell a, PackedCell b);
  /** Average height in such a rectangle. */
  i16 average_height(const u32 *rectangle);

  /** Mark the cells around this PackedCell. When too many wait, all are worked off at once. */
  void queue_terrain_update(u32 cell, u32 radius, u32 redraws);
  /** Work off all marked cells: split lines, flags, coasts and pictures. */
  void process_terrain_updates();
  /** Set the cell flags that tell what scenery stands in this PackedCell. */
  void refresh_scenery_flags(u32 cell);
  /** Mode 0 hides the whole map and 1 reveals it, others reveal the cells around this one. */
  void reveal_cells(i32 mode, PackedCell cell);
  /** Protect the ground where a Shaman returns, or give it back. */
  void mark_reincarnation_site(const MapPoint *point, TribeId tribe, i8 is_site);
  void mark_tower_coverage(u8 tribes);
  void step_burnt_ground();
  u32 calc_cell_shade(const Cell *cell);

  void add_terrain_light(Object *object, u8 strength, u8 flicker, u8 kind);
  void clear_terrain_light(TerrainLight *light);
  void update_terrain_lights();
}

/** A point further on in a direction. Angle 0 is +y and 512 is +x. */
inline MapPoint moved_toward(MapPoint point, u32 angle, i32 distance) {
  return point.moved(sine(angle) * distance >> 16, cosine(angle) * distance >> 16);
}

/** Angle of the shorter way between two points. */
inline u16 angle_toward(MapPoint from, MapPoint to) {
  return calc_angle(i16(to.x - from.x), -i16(to.y - from.y)) & 2047;
}
