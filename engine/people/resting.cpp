// Where people rest who have nothing to do.
#include "buildings/buildings.h"
#include "people/people.h"
#include "world/world.h"

/** They look for a place in so many rings of cells around their anchor. */
constexpr i32 search_rings = 16;
/** Places in a circle of people, from 1 on. Place 0 is its middle. */
constexpr i32 places = 6;
constexpr u32 all_taken = 0x7e;

/** Who rests in a cell. */
struct Resting {
  u32 taken;  // a bit for each place
  i32 people;
};

static Resting who_rests(const Cell &cell, PackedCell place, const Object *except) {
  Resting resting = {};
  for (const Object *o = first_in(cell); o; o = next_in_cell(*o)) {
    if (o->kind != Kind::person || o == except) continue;
    const PersonPart &person = o->as_person;
    if (!person.has(Assignment::has_resting_place) || person.resting_cell != place) continue;
    resting.taken |= 1 << (person.resting_slot & 0xf);
    resting.people++;
  }
  return resting;
}

/** Whether he can stand on the ground there. */
static bool can_rest_at(const Object &person, MapPoint point) {
  const i32 steepest = movement_types[person.physics].slope_limit;
  if (terrain_cell_height_range(point.half_cell().corner().packed()) > steepest) return false;
  return terrain_supports_person(&point);
}

/**
 * Ours, for a crowd: the turn in which each cell was last found full. Whoever looks for a place later in that turn goes
 * past it. Else each of hundreds would look at the same people again.
 */
static u16 full_in_turn[map_cells * map_cells];

/** The turn as it is noted there, never 0. */
static u16 this_turn() { return u16(game_state.turn) | 1 << 15; }

#ifdef __wasm__
void forget_full_cells() {
  for (u16 &turn : full_in_turn) turn = 0;
}
#endif

static bool is_known_full(HalfCell cell) { return full_in_turn[cell_row(cell)] == this_turn(); }

/** Takes the first free place in this cell. */
static bool takes_place(Object &person, HalfCell cell) {
  const bool is_crowd = has(SessionFlag2::crowd);
  if (is_crowd && is_known_full(cell)) return false;
  const PackedCell packed = cell.packed();
  // The original looks at the ground first, and walks through all people of the cell again for each place. In a crowd
  // nearly all places are taken, and that is half of a turn
  const Resting resting = who_rests(cell_at(cell), packed, &person);
  if ((resting.taken & all_taken) == all_taken || !resting_cell_available(&cell_at(cell))) {
    if (is_crowd) full_in_turn[cell_row(cell)] = this_turn();
    return false;
  }
  for (i32 place = 1; place <= places; place++) {
    if (resting.taken & 1 << place) continue;
    const i16 *const way = &resting_circles[6][2 * place];
    if (!can_rest_at(person, centre_of_cell(cell).moved(way[0], way[1]))) continue;
    // The first one begins a circle for one
    const i32 circle = resting.people == 0 ? 1 : 0;
    person.as_person.resting_slot = circle << 4 | place;
    person.as_person.resting_cell = packed;
    return true;
  }
  return false;
}

// 004d5120
HOOKABLE u8 find_resting_slot(Object *person) {
  const u8 search = start_cell_search(SearchType::rings, person->heading, 0, search_rings);
  if (search == 0) return false;
  MapPoint anchor = person->as_person.anchor;
  const Cell &cell = cell_at(anchor.half_cell());
  if (cell.has(CellFlag::building)) building_outside_point(find(cell.building_id()), &anchor);
  const HalfCell middle = anchor.half_cell().corner();
  bool is_found = false;
  i32 x, y;
  while (!is_found && next_search_cell(search, &x, &y)) is_found = takes_place(*person, middle.moved(2 * x, 2 * y));
  end_cell_search(search);
  return is_found;
}
