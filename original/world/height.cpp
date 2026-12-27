#include "records/state.h"
#include "world/world.h"

/** Part of a height difference, `share` of 256. */
static i32 slope(i32 difference, i32 share) { return difference * share >> 8; }

// 0044e940
GAME_FUNCTION i16 calc_point_height(u16 x, u16 y) {
  const HalfCell place{u8(x >> 8), u8(y >> 8)};
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  // Place inside the cell, in 256 parts of its side
  const i32 along_x = x % cell_size / 2, along_y = y % cell_size / 2;

  // Each of the two slopes is rounded down on its own
  if (!cell_at(place).has(CellFlag::splits_across)) {
    if (along_y < along_x) return own + slope(plus_x - own, along_x) + slope(plus_xy - plus_x, along_y);
    return own + slope(plus_y - own, along_y) + slope(plus_xy - plus_y, along_x);
  }
  if (along_x + along_y < 256) return own + slope(plus_x - own, along_x) + slope(plus_y - own, along_y);
  return plus_xy + slope(plus_x - plus_xy, 256 - along_y) + slope(plus_y - plus_xy, 256 - along_x);
}

// 0044f600
GAME_FUNCTION i32 terrain_cell_height_range(PackedCell cell) {
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(unpacked(cell));
  return larger(larger(own, plus_y), larger(plus_xy, plus_x)) - smaller(smaller(own, plus_y), smaller(plus_xy, plus_x));
}

// 0044f750
GAME_FUNCTION i32 terrain_triangle_height_range(const MapPoint *point) {
  const HalfCell place = point->half_cell();
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  const i32 along_x = point->x % cell_size / 2, along_y = point->y % cell_size / 2;
  // Three of the four corners
  i32 a = own, b = plus_y, c = plus_x;
  if (!cell_at(place).has(CellFlag::splits_across)) {
    if (along_y < along_x) b = plus_xy;
    else c = plus_xy;
  } else if (along_x + along_y >= 256) {
    a = plus_xy;
  }
  return larger(larger(a, b), larger(c, 0)) - smaller(smaller(a, b), smaller(c, highest_ground));
}

// 0044eb40
GAME_FUNCTION i16 average_height(const u32 *rectangle) {
  const HalfCell corner{u8(rectangle[0]), u8(rectangle[1])};
  // The size is in half cells, but the original takes it for whole ones. So it also counts cells beyond the end
  const i32 width = rectangle[2], depth = rectangle[3];
  if (width == 0 || depth == 0) return 0;
  i32 sum = 0;
  for (i32 y = 0; y < depth; y++)
    for (i32 x = 0; x < width; x++) sum += cell_at(corner.moved(2 * x, 2 * y)).height;
  return sum / (width * depth);
}

// 0044fd80
GAME_FUNCTION i16 average_corner_height(const FoundCell *corners, i32 count) {
  i32 sum = 0;
  for (i32 i = 0; i < count; i++) sum += cell_at(corners[i].place).height;
  return sum / count;
}

/** The first scenery in a cell that is not low, or none. */
static const Object *find_high_scenery(const Cell &cell) {
  const Object *object = first_in(cell);
  while (object && (object->kind != Kind::scenery || type_of_scenery(*object).has(SceneryTypeFlag::low)))
    object = next_in_cell(*object);
  return object;
}

// 0044e860
GAME_FUNCTION u16 height_of_thing_at(u16 x, u32 y) {
  const i32 ground = calc_point_height(x, y);
  const Cell &cell = cell_at(MapPoint{x, u16(y)}.half_cell());
  const bool has_building = cell.building_id() != ObjectId::none && cell.has(CellFlag::building);
  const Object *const thing = has_building ? find(cell.building_id()) : find_high_scenery(cell);
  return thing ? ground + model_of(*thing).bounds_max[1] / 2 : ground;
}

// 0044fde0
GAME_FUNCTION u8 step_terrain_height(Cell *corner, i16 goal, i16 most, i8 updates_map) {
  const i32 left = goal - corner->height;
  if (left == 0) return true;
  const bool arrives = absolute(left) <= most;
  if (arrives) corner->height = goal;
  else corner->height += left > 0 ? most : -most;
  if (updates_map) {
    const i32 row = corner - game_state.cells;
    const PackedCell place = HalfCell{u8(row % map_cells * 2), u8(row / map_cells * 2)}.packed();
    queue_terrain_update(u16(place), 2, true);
    process_terrain_updates();
    notify_terrain_objects(new_height, u16(place), 1, i8(TribeId::nobody));
  }
  return arrives;
}

// 00498370
GAME_FUNCTION void set_flat_land() {
  for (Cell &cell : game_state.cells) cell.height = 100;
  queue_terrain_update(0, 64, true);
}
