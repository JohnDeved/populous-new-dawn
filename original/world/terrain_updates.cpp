// What follows from a change of the ground: flags, coasts and pictures of the cells, and who gets to know.
#include "buildings/buildings.h"
#include "draw/draw.h"
#include "paths/paths.h"
#include "paths/wood.h"
#include "people/people.h"
#include "world/world.h"

constexpr u8 strong_fire = 171;  // in `cliff`

// 0044ddf0
GAME_FUNCTION void queue_terrain_update(u32 cell, u32 radius, u32 redraws) {
  const i32 cells = i16(radius);
  const HalfCell first = unpacked(PackedCell(cell)).moved(-2 * cells, -2 * cells);
  const i32 side = 2 * cells + 1;
  for (i32 y = 0; y < side; y++) {
    for (i32 x = 0; x < side; x++) {
      const HalfCell place = first.moved(2 * x, 2 * y);
      u8 &is_marked = is_cell_marked[cell_row(place)];
      cells_asked_to_mark++;
      if (is_marked) {
        repeated_mark_count++;
      } else {
        marked_cells[marked_cell_count] = place.packed();
        marked_cell_redraws[marked_cell_count] = redraws;
        marked_cell_count++;
        is_marked = true;
      }
      if (marked_cell_count == most_marked_cells) process_terrain_updates();
    }
  }
  // The whole map takes many rounds, and the first ones do not know the later ones. So it is done twice
  if (cells != map_cells / 2) return;
  process_terrain_updates();
  if (whole_map_second_pass) return;
  whole_map_second_pass = true;
  queue_terrain_update(cell, radius, redraws);
  whole_map_second_pass = false;
}

// 0044e850
GAME_FUNCTION void queue_whole_map_update() { queue_terrain_update(0, map_cells / 2, true); }

// 0044ddc0
GAME_FUNCTION void clear_terrain_queue() {
  for (PackedCell &cell : marked_cells) cell = PackedCell(0);
  for (u8 &redraws : marked_cell_redraws) redraws = false;
  for (u8 &is_marked : is_cell_marked) is_marked = false;
  marked_cell_count = 0;
}

static i32 height_at(HalfCell place) { return cell_at(place).height; }

/**
 * Whether the two triangles meet on the line from the +x to the +y corner. They meet at the corners that are nearest to
 * the average height. The one that sticks out most is the tip of a triangle.
 */
static bool splits_across(const CornerHeights &corners) {
  const auto [own, plus_y, plus_xy, plus_x] = corners;
  const i32 average = (own + plus_y + plus_xy + plus_x) >> 2;
  const i32 along = larger(distance(average, own), distance(average, plus_xy));
  const i32 across = larger(distance(average, plus_x), distance(average, plus_y));
  return along >= across;
}

/** Highest and lowest of the nine corners around the cell's own one. */
struct Surroundings {
  i32 highest, lowest;
  int lowest_at;  // number for corner_around
};

static Surroundings look_around(HalfCell place) {
  Surroundings found{0, highest_ground + 1, 0};
  for (int i = 0; i < 9; i++) {
    const i32 height = height_at(corner_around(place, i));
    found.highest = larger(found.highest, height);
    if (height >= found.lowest) continue;
    found.lowest = height;
    found.lowest_at = i;
  }
  return found;
}

/** Boats land where all corners of a cell are at the water, with no building beside it and no steep way up. */
static bool is_flat_beach(HalfCell place) {
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  if (own != 0 || plus_y != 0 || plus_xy != 0 || plus_x != 0) return false;
  for (int i = 1; i < 9; i++)
    if (cell_at(corner_around(place, i)).has(CellFlag::building)) return false;
  const i32 highest = steep_walk_limit * 7 / 8;
  for (i32 y = -2; y <= 4; y += 2)
    for (i32 x = -2; x <= 4; x += 2)
      if (height_at(place.moved(x, y)) > highest) return false;
  return true;
}

static void set_to(Cell &cell, CellFlag flag, bool is_set) {
  if (is_set) cell.set(flag);
  else cell.clear(flag);
}

static void update_shape(HalfCell place) {
  Cell &cell = cell_at(place);
  set_to(cell, CellFlag::splits_across, splits_across(corner_heights(place)));
  cell.set(CellFlag::shade_changed);
  const auto [highest, lowest, lowest_at] = look_around(place);
  cell.object_shadow = (cell.object_shadow & 0xf) | lowest_at << 4;
  // On burnt ground the byte holds the heat
  if (!cell.has(CellFlag::burnt)) cell.cliff = highest == 0 ? 0 : limited((highest - lowest) >> 3, 1, 127);
  // A cell that sinks to 0 with all its corners keeps the flag it had
  if (highest != 0) set_to(cell, CellFlag::dry_and_low, lowest >= 1 && highest <= 511);
  set_to(cell, CellFlag::flat_beach, is_flat_beach(place));
}

static void update_category(HalfCell place) {
  Cell &cell = cell_at(place);
  const u8 own = cell.cliff, plus_y = cell_at(place.moved(0, 2)).cliff, plus_xy = cell_at(place.moved(2, 2)).cliff,
           plus_x = cell_at(place.moved(2, 0)).cliff;
  set_to(cell, CellFlag::burns,
         own >= strong_fire || plus_y >= strong_fire || plus_xy >= strong_fire || plus_x >= strong_fire);
  const i32 corners = (own != 0) + (plus_y != 0) * 2 + (plus_xy != 0) * 4 + (plus_x != 0) * 8;
  cell.category = (cell.category & 0xf0) | (category_by_corners[corners] & 0xf);
  if (!terrain_of(cell).is(Terrain::coast)) cell.clear(CellFlag::flat_beach);
}

/** Land at height 0 with land on its three lower sides would look like water. */
static void raise_from_water(HalfCell place) {
  Cell &cell = cell_at(place);
  if (has(SessionFlag::keeps_low_ground) || cell.height != 0) return;
  const bool is_inland = terrain_of(cell).is(Terrain::land) &&
                         terrain_of(cell_at(place.moved(0, -2))).is(Terrain::land) &&
                         terrain_of(cell_at(place.moved(-2, -2))).is(Terrain::land) &&
                         terrain_of(cell_at(place.moved(-2, 0))).is(Terrain::land);
  if (is_inland) cell.height = 1;
}

// 0044df40
GAME_FUNCTION void process_terrain_updates() {
  for (i32 i = 0; i < marked_cell_count; i++) update_shape(unpacked(marked_cells[i]));
  for (i32 i = 0; i < marked_cell_count; i++) update_category(unpacked(marked_cells[i]));
  for (i32 i = 0; i < marked_cell_count; i++) {
    raise_from_water(unpacked(marked_cells[i]));
    if (marked_cell_redraws[i]) shade_cell(marked_cells[i]);
  }
  for (i32 i = 0; i < marked_cell_count; i++)
    if (marked_cell_redraws[i]) rebuild_globe_tile(marked_cells[i]);
  marked_cell_count = 0;
  clear(SessionFlag::keeps_low_ground);
  for (u8 &is_marked : is_cell_marked) is_marked = false;
}

static void notify_object(Object &object, u8 changes) {
  if (changes & new_height) object.set(Flag2::ground_changed);
  if (changes & heat) object.set(Flag2::was_hit);
}

static void notify_people_and_things(HalfCell place, u8 changes, TribeId attacker) {
  for (Object *o = first_in(cell_at(place)); o; o = next_in_cell(*o)) {
    notify_object(*o, changes);
    if (!(changes & heat) || o->kind != Kind::person) continue;
    // A Shaman does not burn in her own fire
    if (o->person_model == PersonModel::shaman && o->tribe == attacker) o->clear(Flag2::was_hit);
    else note_attacker_tribe(o, i8(attacker));
  }
}

static void notify_building(Cell &cell, u8 changes, TribeId attacker) {
  if (cell.building_id() == ObjectId::none) return;
  Object *const building = find(cell.building_id());
  if (cell.has(CellFlag::building)) {
    if (changes & new_height) cell.set(CellFlag::ground_changed);
    if (changes & heat) record_building_attacker(building, i8(attacker));
  }
  notify_object(*building, changes);
}

/** The ground near a Shaman's site has changed. The distance does not go over the edge of the map. */
static void notify_sites(HalfCell place, i32 radius) {
  const MapPoint centre = centre_of_cell(place);
  const i32 reach = (radius + 6) * cell_size;
  for (int i = 0; i < max_tribes; i++) {
    const Tribe &tribe = game_state.tribes[i];
    if (!tribe.active || tribe.defeat_timer != 0) continue;
    if (distance(i16(centre.x), i16(tribe.start.x)) < reach && distance(i16(centre.y), i16(tribe.start.y)) < reach)
      game_state.start_ground_changed[i] = true;
  }
}

// 0044f2f0
GAME_FUNCTION void notify_terrain_objects(u8 changes, u32 cell, u32 radius, i8 attacker) {
  if (changes & new_height) request_minimap_land_repaint();
  const i32 cells = i16(radius);
  const HalfCell centre = unpacked(PackedCell(cell)), first = centre.moved(-2 * cells, -2 * cells);
  const i32 side = 2 * cells + 1;
  for (i32 y = 0; y < side; y++) {
    for (i32 x = 0; x < side; x++) {
      const HalfCell corner = first.moved(2 * x, 2 * y);
      notify_people_and_things(corner, changes, TribeId(attacker));
      // The four cells that meet at this corner
      notify_building(cell_at(corner), changes, TribeId(attacker));
      notify_building(cell_at(corner.moved(0, -2)), changes, TribeId(attacker));
      notify_building(cell_at(corner.moved(-2, -2)), changes, TribeId(attacker));
      notify_building(cell_at(corner.moved(-2, 0)), changes, TribeId(attacker));
    }
  }
  if (!(changes & new_height)) return;
  update_walk_masks(PackedCell(cell), radius);
  notify_sites(centre, cells);
  invalidate_wood_routes(PackedCell(cell), radius);
}

// 0044fad0
GAME_FUNCTION void refresh_scenery_flags(u32 cell_number) {
  Cell &cell = cell_at(PackedCell(cell_number));
  const bool blocked_before = cell.has(CellFlag::scenery_blocks_walking);
  bool marks = false, blocks = false;
  // It stops at the first scenery that marks the cell. What lies behind it blocks nobody
  for (const Object *o = first_in(cell); o && !marks; o = next_in_cell(*o)) {
    if (o->kind != Kind::scenery) continue;
    const SceneryType &type = type_of_scenery(*o);
    marks = type.has(SceneryTypeFlag::marks_cell);
    const bool is_open_portal = o->scenery_model == SceneryModel::portal && o->as_scenery.is_open == 1;
    if (type.has(SceneryTypeFlag::blocks_walking) && !is_open_portal) blocks = true;
  }
  set_to(cell, CellFlag::scenery, marks);
  set_to(cell, CellFlag::scenery_blocks_walking, blocks);
  if (blocks != blocked_before) update_walk_masks(PackedCell(cell_number), 1);
}

// 0042c130
GAME_FUNCTION void clear_cell_categories() {
  for (Cell &cell : game_state.cells) cell.category = 0;
}

// 0044fa30
GAME_FUNCTION void clear_cell_flag_4_and_light() {
  for (Cell &cell : game_state.cells) {
    cell.clear(CellFlag::closed);
    cell.object_shadow &= 0xf0;
    cell.building &= 0x3ff;
  }
}
