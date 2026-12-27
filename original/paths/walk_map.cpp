// Where one can walk: two maps of 256 x 256 bits, for steep and for gentle ground, and the test for buildings.
#include "../buildings/buildings.h"
#include "../people/people.h"
#include "paths.h"

/** Height between the lowest and the highest corner. Water counts as 0, and the lowest as 1024 at most. */
static i32 climb(i32 a, i32 b, i32 c, i32 d) {
  const i32 lowest = smaller(smaller(a, b), smaller(c, d));
  const i32 highest = larger(larger(a, b), larger(c, d));
  return larger(highest, 0) - smaller(lowest, 1024);
}

// 00422bd0
/** Whether the ground in a quarter of a cell is flat enough to walk on. */
GAME_FUNCTION bool terrain_quarter_passable(PackedCell quarter, i32 steepest) {
  const HalfCell place = unpacked(quarter);
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  const bool far_x = place.x & 1, far_y = place.y & 1;
  // The line between the two triangles crosses two of the quarters. The other two lie in one triangle,
  // and the corner opposite does not belong to it
  const bool in_one_triangle = cell_at(place).has(CellFlag::splits_across) == (far_x == far_y);
  if (!in_one_triangle) return climb(own, plus_y, plus_xy, plus_x) <= steepest;
  if (far_x) return climb(plus_x, plus_xy, far_y ? plus_y : own, plus_x) <= steepest;
  return climb(own, plus_y, far_y ? plus_xy : plus_x, own) <= steepest;
}

static void update_walk_mask(u8 *mask, i32 steepest, HalfCell first, i32 side) {
  game_state.walk_map_pointer = mask;
  for (i32 row = 0; row < side; row++) {
    for (i32 column = 0; column < side; column++) {
      const HalfCell place = first.moved(column, row);
      const Cell &cell = cell_at(place);
      const bool is_open = !cell.has(CellFlag::closed) && !cell.has(CellFlag::scenery_blocks_walking);
      const u32 number = place.y * 256 + place.x;
      const u8 bit = 1 << number % 8;
      if (is_open && terrain_quarter_passable(place.packed(), steepest)) mask[number / 8] |= bit;
      else mask[number / 8] &= ~bit;
    }
  }
}

// 00422a60
/** Make both maps anew around a cell, up to `radius` cells away. */
GAME_FUNCTION void update_walk_masks(PackedCell cell, i16 radius) {
  const HalfCell first = unpacked(cell).moved(-2 * radius, -2 * radius);
  const i32 side = 4 * radius + 1;
  update_walk_mask(game_state.steep_walk_mask, steep_walk_limit, first, side);
  update_walk_mask(game_state.gentle_walk_mask, gentle_walk_limit, first, side);
  game_state.walk_map_pointer = game_state.steep_walk_mask;
}

static bool is_walkable_ground(HalfCell place, i32 steepest) {
  const Cell &cell = cell_at(place);
  return !cell.has(CellFlag::closed) && terrain_cell_height_range(place.corner().packed()) <= steepest &&
         terrain_of(cell).is(Terrain::land);
}

// 00518070
/** Whether a cell is closed to the person whose path is searched, path_person. */
GAME_FUNCTION u32 path_cell_blocked(PackedCell cell_number) {
  const Object *const person = game_state.path_person;
  const Cell &cell = cell_at(cell_number);
  const bool on_building = cell.has(CellFlag::building);
  if (on_building && !person->has(Flag4::may_enter_building)) {
    // Only the way out of the building he is in is open to him
    if (!person->has(Flag2::leaves_building)) return true;
    const Object *const building = building_at_person(person, 0);
    return !building || cell.building_id() != building->id;
  }
  if (!is_walkable_ground(unpacked(cell_number), game_state.path_steepest)) return true;
  return on_building && building_blocks_person(person, &cell);
}
