#include "people/people.h"
#include "records/state.h"
#include "world/world.h"

static bool is(HalfCell place, Terrain terrain) { return terrain_of(cell_at(place)).is(terrain); }

// 0044f980
GAME_FUNCTION u8 terrain_supports_person(const MapPoint *point) {
  const TerrainCategory &terrain = terrain_of(cell_at(point->half_cell()));
  if (terrain.is(Terrain::land)) return true;
  if (!terrain.is(Terrain::coast)) return false;
  // The parts of the cell. The first byte is the row at the far end of y, its highest bit the part at the near end of x
  const i32 column = point->x % cell_size / 64, row = point->y % cell_size / 64;
  return terrain.standing[7 - row] & 1 << (7 - column);
}

// 0044ebe0
GAME_FUNCTION u8 has_non_land(PackedCell cell, i16 radius) {
  const HalfCell first = unpacked(cell).moved(-2 * radius, -2 * radius);
  const i32 side = 2 * radius + 1;
  for (i32 y = 0; y < side; y++)
    for (i32 x = 0; x < side; x++)
      if (!is(first.moved(2 * x, 2 * y), Terrain::land)) return true;
  return false;
}

// 004508f0
GAME_FUNCTION u32 random_point_on_coast(MapPoint *point, const Cell *cell, PackedCell cell_number) {
  const TerrainCategory &terrain = terrain_of(*cell);
  if (terrain.has_standing_points != 1) return false;
  const u8 part = terrain.standing_points[next_random(game_state.random) % 2];
  *point = corner_of_cell(unpacked(cell_number)).moved(part % 8 * 64, part / 8 * 64);
  return true;
}

// 005022d0
GAME_FUNCTION void random_walkable_place(MapPoint *point) {
  constexpr i32 step_x[4] = {0, 2, 2, 2}, step_y[4] = {2, 2, 0, -2};
  const HalfCell start = unpacked(PackedCell(next_random(game_state.random)));
  const u32 first_direction = next_random(game_state.random);
  // Straight across the whole map, in up to four directions
  for (u32 turn = 0; turn < 4; turn++) {
    const u32 direction = (first_direction + turn) % 4;
    for (i32 step = 0; step < map_cells; step++) {
      const MapPoint middle = centre_of_cell(start.moved(step * step_x[direction], step * step_y[direction]));
      calc_point_height(middle.x, middle.y);  // a height that nobody needs
      if (standing_collision(&middle, false)) continue;
      *point = middle;
      return;
    }
  }
}

// A walk over connected water. It visits the rows of water one by one

/** Cells where the walk goes on. */
struct WaterWalk {
  static constexpr int most_cells = 100;

  int next = 0, end = 0;
  i32 count = 0;

  static bool is_new(HalfCell place) {
    return is(place, Terrain::water) && cell_marks[cell_row(place)] != cell_mark_value;
  }
  void visit(HalfCell place) {
    cell_marks[cell_row(place)] = cell_mark_value;
    count++;
  }
  /** Remember a cell for later. Returns false when the list is full. */
  bool add(HalfCell place) {
    if (!is_new(place)) return true;
    water_cells_to_visit[end++] = place.packed();
    return end < most_cells;
  }
  /** Go along the row until the water ends. */
  bool follow_row(HalfCell place, i32 step, i32 most) {
    for (; is_new(place) && count < most; place = place.moved(step, 0)) {
      visit(place);
      if (!add(place.moved(0, 2)) || !add(place.moved(0, -2))) return false;
    }
    return true;
  }
};

/** The cell itself or one beside it. Says whether there is water. */
static bool find_water_near(HalfCell &place) {
  constexpr i32 step_x[5] = {0, 2, -2, 0, 0}, step_y[5] = {0, 0, 0, 2, -2};
  for (int i = 0; i < 5; i++) {
    const HalfCell near = place.moved(step_x[i], step_y[i]);
    if (!is(near, Terrain::water)) continue;
    place = near;
    return true;
  }
  return false;
}

// 004f6fd0
GAME_FUNCTION i32 count_connected_water(PackedCell start, i32 most) {
  begin_marking(255);
  HalfCell place = unpacked(start);
  if (!find_water_near(place)) return -1;
  WaterWalk walk;
  water_cells_to_visit[walk.end++] = place.packed();
  while (walk.next < walk.end && walk.count < most) {
    place = unpacked(water_cells_to_visit[walk.next++]);
    // The original does not look above and below this cell. So it misses some water, such as a channel along y
    if (WaterWalk::is_new(place)) walk.visit(place);
    if (!walk.follow_row(place.moved(-2, 0), -2, most) || !walk.follow_row(place.moved(2, 0), 2, most))
      return WaterWalk::most_cells + 1;
  }
  return walk.count;
}

// 0044fe80
GAME_FUNCTION Object *nearest_object_in_cell(u8 kind, u8 model, const MapPoint *point, const MapPoint *to) {
  Object *nearest = nullptr;
  i32 shortest = 0xfffffff;
  for (Object *o = first_in(cell_at(point->half_cell())); o; o = next_in_cell(*o)) {
    if (o->kind != Kind(kind) || o->model != model) continue;
    const i32 x = way_round(o->position.x, to->x), y = way_round(o->position.y, to->y);
    const i32 way = isqrt(x * x + y * y);
    if (way >= shortest) continue;
    shortest = way;
    nearest = o;
  }
  return nearest;
}
