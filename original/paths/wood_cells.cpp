#include "../buildings/buildings.h"
#include "../people/people.h"
#include "paths.h"
#include "wood.h"

extern "C" bool wood_is_free(const Object *wood);

// 00493f10
GAME_FUNCTION Object *first_timber_in_cell(const Cell *cell, TribeId tribe) { return find_wood(*cell, tribe); }

// 00493d50
GAME_FUNCTION u32 block_has_timber(PackedCell block, TribeId tribe) {
  for (int i = 0; i < 4; i++)
    if (find_wood(cell_at(cell_of_block(unpacked(block), i)), tribe)) return true;
  return false;
}

// 00494720
/** The four cells of a block, the nearest to a place first. */
GAME_FUNCTION void ordered_timber_cells(TimberCell *cells, PackedCell from, PackedCell block) {
  for (int i = 0; i < 4; i++) {
    const HalfCell cell = cell_of_block(unpacked(block), i);
    cells[i] = {i16(rough_distance(cell, unpacked(from))), cell.packed()};
  }
  for (int end = 3; end > 0; end--) {
    for (int i = 0; i < end; i++) {
      if (cells[i + 1].distance >= cells[i].distance) continue;
      const TimberCell further = cells[i];
      cells[i] = cells[i + 1];
      cells[i + 1] = further;
    }
  }
}

// 00494360
/** The first free tree or log of a block, from the nearest cell on. */
GAME_FUNCTION Object *choose_timber_in_block(const TimberSearch *search, const TimberCandidate *candidate,
                                             u8 skip_entrance, u8 skip_needed) {
  TimberCell cells[4];
  ordered_timber_cells(cells, search->cell, candidate->cell);
  for (const TimberCell &place : cells) {
    if (skip_entrance && place.cell == search->cell) continue;
    if (skip_needed && timber_needed_by_neighbors(place.cell, search->tribe)) continue;
    for (Object *wood = find_wood(cell_at(place.cell), search->tribe); wood; wood = next_in_cell(*wood))
      if (is_wood(*wood) && wood_is_free(wood)) return wood;
  }
  return nullptr;
}

/** Wood that a building still needs, if its door is in this cell. */
static i32 wood_needed_at(const Object &building, PackedCell cell) {
  MapPoint outside;
  if (building.kind == Kind::plan) building_plan_outside_point(&building, &outside);
  else building_outside_point(&building, &outside);
  if (outside.half_cell().corner().packed() != cell) return 0;
  u32 cost;
  i32 delivered;
  missing_wood(&building, &cost, &delivered, nullptr, nullptr);
  return cost - delivered;
}

// 00494490
/** Whether the buildings around with their door here need all the free wood in this cell. */
GAME_FUNCTION bool timber_needed_by_neighbors(PackedCell cell_number, TribeId tribe) {
  const HalfCell place = unpacked(cell_number);
  const ObjectId buildings[4] = {cell_at(place.moved(2, 0)).building_id(), cell_at(place.moved(-2, 0)).building_id(),
                                 cell_at(place.moved(0, 2)).building_id(), cell_at(place.moved(0, -2)).building_id()};
  bool has_neighbor = false;
  i32 needed = 0;
  for (const ObjectId id : buildings) {
    if (id != ObjectId::none) has_neighbor = true;
    if (const Object *const building = find_living(id)) needed += wood_needed_at(*building, cell_number);
  }
  if (!has_neighbor) return false;
  i32 wood = 0;
  for (const Object *object = find_wood(cell_at(place), tribe); object; object = next_in_cell(*object))
    if (is_wood(*object) && wood_is_free(object)) wood += object->scenery.wood;
  return wood <= needed;
}

// 00494d10
/** Length of the route to the wood in a block. Only the first cell counts to which there is a route. */
GAME_FUNCTION TimberRoute measure_timber_route(PackedCell from, PackedCell block, Object *person, i16 *length,
                                               TribeId tribe) {
  TimberCell cells[4];
  ordered_timber_cells(cells, from, block);
  RouteMeasure &measure = game_state.route_measure;
  for (const TimberCell &place : cells) {
    const MapPoint centre = centre_of_cell(unpacked(place.cell));
    const Position position{centre.x, centre.y, calc_point_height(centre.x, centre.y)};
    if (person_step_collision(person, &position) || !find_wood(cell_at(place.cell), tribe)) continue;

    const HalfCell start_cell = unpacked(from), goal_cell = unpacked(place.cell);
    RoutePoint start{start_cell.x, start_cell.y, 0, 0}, goal{goal_cell.x, goal_cell.y, 0, 0};
    game_state.path_steepest = steep_walk_limit;
    game_state.path_person = person;
    measure.measure_route = 1;
    measure.probed_route_length = 0;
    measure.route_territories = 0;
    game_state.path_stay_aboard = 0;
    const u32 result = search_person_path(0, person, &start, &goal, 0, false);
    measure.measure_route = 0;
    if (result == 1) continue;
    *length = measure.probed_route_length;
    const u32 foreign = measure.route_territories & ~(1 << (u8(person->tribe) & 31));
    return foreign ? TimberRoute::over_foreign_land : TimberRoute::free;
  }
  return TimberRoute::none;
}
