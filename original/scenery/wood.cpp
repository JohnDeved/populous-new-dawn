// Trees and logs: how wood is found, taken and carried, and how it comes back.
#include "paths/wood.h"

#include "buildings/buildings.h"
#include "effects/effects.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/paths.h"
#include "people/people.h"
#include "scenery/scenery.h"
#include "world/world.h"

constexpr int search_rings = 16;
constexpr i32 try_again = 256;  // turns, when a tree finds no place
constexpr u8 reservation_time = 64;

static bool is_tree_to_chop(const Object &object) {
  return object.kind == Kind::scenery && type_of_scenery(object).has(SceneryTypeFlag::must_be_chopped);
}

// 004a7730
GAME_FUNCTION Object *tree_in_cell(const MapPoint *point) {
  const Cell &cell = cell_at(point->half_cell());
  if (!cell.has(CellFlag::scenery)) return nullptr;
  Object *object = first_in(cell);
  while (object && !is_tree_to_chop(*object)) object = next_in_cell(*object);
  return object;
}

// 004a77d0
GAME_FUNCTION i32 sum_wood_in_cell(const Position *point) {
  i32 sum = 0;
  for (const Object *object = first_in(cell_at(point->point().half_cell())); object; object = next_in_cell(*object))
    if (is_wood(*object)) sum += object->as_scenery.wood;
  return sum;
}

// 004a8e10
GAME_FUNCTION bool wood_is_free(const Object *wood) { return !wood->has(Flag4::reserved); }

// 004a8e20
GAME_FUNCTION void reserve_wood(Object *wood) {
  if (wood->has(Flag4::reserved)) return;
  wood->reaction_duration = reservation_time;
  wood->reaction_timer++;
  if (wood->reaction_timer >= larger(wood->as_scenery.wood / wood_per_log, 1)) wood->set(Flag4::reserved);
}

/** Leave a mark where the tree comes back. Computer tribes wait only 5/8 of the time for it. */
static void plan_return(const Object &tree, i32 taker) {
  u32 turns = type_of_scenery(tree).return_turns;
  if (taker != -1 && tribe_at(taker).player_type == PlayerType::computer) turns = (turns >> 1) + (turns >> 3);
  give_creation_args(i32(tree.kind), tree.model, turns);
  create_object(Kind::scenery, u8(SceneryModel::regrowing_tree), u8(tree.tribe), &tree.position);
}

// 004a79f0
GAME_FUNCTION void take_wood(Object *wood, i32 change, i32 taker) {
  SceneryPart &part = wood->as_scenery;
  const SceneryType &type = type_of_scenery(*wood);
  part.wood = smaller(larger(part.wood + change, 0), type.wood);
  if (change < 0) {
    wood->clear(Flag4::reserved);
    if (wood->reaction_timer != 0) wood->reaction_timer--;
  }
  if (part.wood < wood_per_log) {
    if (wood->scenery_model != SceneryModel::log && type.return_turns != 0) plan_return(*wood, taker);
    return delete_object(wood);
  }
  // From a sixth of the full size on
  const i32 full = model_of(*wood).scale, smallest = full / 6;
  part.draw_scale = (full - smallest) * part.wood / type.wood + smallest;
}

static i32 wood_of(const Object &object) {
  switch (object.kind) {
    case Kind::person: return object.as_person.cargo;
    case Kind::scenery: return object.as_scenery.wood;
    case Kind::plan: return object.as_plan.wood;
    default: return 0;
  }
}

/** How much more wood somebody can carry, or a building needs. */
static i32 room_for_wood(const Object &object) {
  switch (object.kind) {
    case Kind::person: return i16(type_of_person(object).wood) - object.as_person.cargo;
    case Kind::building: {
      const BuildingType &type = type_of_building(object);
      if (!type.has(BuildingTypeFlag::workshop)) return 0;
      return i16(vehicle_types[type.product].wood) - object.as_building.progress;
    }
    case Kind::plan: return building_types[u8(object.as_plan.building_model)].wood_cost - object.as_plan.wood;
    default: return 0;
  }
}

// 004a7860
GAME_FUNCTION void wood_transfer(Object *from, Object *to, i32 most) {
  const i32 amount = smaller(smaller(wood_of(*from), most), room_for_wood(*to));
  if (amount <= 0) return;
  if (from->kind == Kind::person) from->as_person.cargo -= amount;
  else if (from->kind == Kind::scenery) take_wood(from, -amount, i32(to->tribe));
  else if (from->kind == Kind::plan) change_plan_wood(from, -amount);
  if (to->kind == Kind::person) to->as_person.cargo += amount;
  else if (to->kind == Kind::building) to->as_building.progress += amount;
  else if (to->kind == Kind::plan) change_plan_wood(to, amount);
}

static bool is_wished(const Object &object, WoodWish wish) {
  if (object.kind != Kind::scenery) return false;
  if (is_tree_to_chop(object)) return wish == WoodWish::any || wish == WoodWish::trees;
  return type_of_scenery(object).has_wood() && (wish == WoodWish::any || wish == WoodWish::logs);
}

static Object *find_wished(const Cell &cell, WoodWish wish) {
  Object *object = first_in(cell);
  while (object && !is_wished(*object, wish)) object = next_in_cell(*object);
  return object;
}

/** The wood is taken as found also when no way leads to it. But the search has effects: it uses up a route, and remembers
 *  a way that failed. */
static void try_way(Object &person, const Object &wood) {
  const Position &place = wood.position;
  if (person.as_person.vehicle != ObjectId::none && person.has(Flag4::boarding)) {  // while he jumps aboard
    const Position at{place.x, place.y, calc_point_height(place.x, place.y)};
    person_step_collision(&person, &at);
    return;
  }
  const HalfCell from = person.position.point().half_cell(), to = place.point().half_cell();
  RoutePoint start{from.x, from.y, 0, 0}, goal{to.x, to.y, 0, 0};
  correct_route_endpoints(&person, &start, &goal);
  if (build_person_route(&person, &start, &goal, 0) == 0) person.clear(Flag4::route_failed);
}

// 004a74e0
GAME_FUNCTION Object *search_wood_route(Object *person, const MapPoint *point, u8 first_ring, u8 last_ring,
                                        WoodWish wish) {
  const u8 search = start_cell_search(SearchType::rings, person->heading, first_ring, last_ring);
  if (search == 0) return nullptr;
  const HalfCell middle = point->half_cell().corner();
  Object *found = nullptr;
  i32 x, y;
  while (!found && next_search_cell(search, &x, &y)) found = find_wished(cell_at(middle.moved(2 * x, 2 * y)), wish);
  if (found) try_way(*person, *found);
  end_cell_search(search);
  return found;
}

/** Whether a person can walk on a quarter of a cell. */
static bool is_flat(HalfCell quarter) {
  const u32 number = quarter.y * 256 + quarter.x;
  return game_state.walk_map_pointer[number / 8] >> number % 8 & 1;
}

/** Everywhere but on a coast, and on land only where people can get it. */
static bool can_hold_log(HalfCell place) {
  const Cell &cell = cell_at(place);
  if (terrain_of(cell).is(Terrain::coast)) return false;
  if (!terrain_of(cell).is(Terrain::land)) return true;
  if (cell.has(CellFlag::scenery) || cell.has(CellFlag::closed)) return false;
  if (cell.has(CellFlag::building) || cell.has(CellFlag::plan)) return false;
  return is_flat(place) && is_flat(place.moved(1, 0)) && is_flat(place.moved(0, 1)) && is_flat(place.moved(1, 1));
}

// 004a8660
GAME_FUNCTION void find_log_drop_cell(MapPoint *point) {
  const u8 search = start_cell_search(SearchType::rings, 0, 0, search_rings);
  if (search == 0) return;
  const HalfCell middle = point->half_cell().corner();
  i32 x, y;
  while (next_search_cell(search, &x, &y)) {
    const HalfCell place = middle.moved(2 * x, 2 * y);
    if (!can_hold_log(place)) continue;
    *point = corner_of_cell(place);
    break;
  }
  end_cell_search(search);
}

// 004a8ce0
GAME_FUNCTION void shift_point_to_door(MapPoint *point) {
  constexpr i8 sides[4][2] = {{0, 1}, {1, 0}, {0, -1}, {-1, 0}};
  const HalfCell place = point->half_cell().corner();
  for (const auto &side : sides) {
    const Cell &cell = cell_at(place.moved(2 * side[0], 2 * side[1]));
    if (!cell.has(CellFlag::building) && !cell.has(CellFlag::plan)) continue;
    const Object *const building = find(cell.building_id());
    if (!building) continue;
    MapPoint door;
    if (building->kind == Kind::plan) building_plan_outside_point(building, &door);
    else building_outside_point(building, &door);
    if (!door.half_cell().is_in_cell_of(place)) continue;
    *point = point->moved(side[0] * 200, side[1] * 200);
    return;
  }
}

// 004a6cc0
GAME_FUNCTION void drop_loose_wood(Object *log) {
  log->tribe = TribeId::nobody;
  MapPoint place = log->position.point();
  find_log_drop_cell(&place);
  place = centre_of_cell(place.half_cell());
  shift_point_to_door(&place);
  place.x += 32 - next_random(game_state.random) % 64;
  place.y += 32 - next_random(game_state.random) % 64;
  log->position.x = place.x;
  log->position.y = place.y;
  insert_object_in_cell(log, &place);
  enter_state(*log, SceneryState::loose);
  log->set(Flag3::measures_velocity);
  log->set(Flag3::measures_whole_turn);
  const SceneryType &type = type_of_scenery(*log);
  set_scenery_model(log, type.draw_type, type.model);
  log->support_height = -32;
  take_wood(log, type.wood, -1);
}

static void step_flying_log(Object &log) {
  SceneryPart &part = log.as_scenery;
  if (part.carrier != ObjectId::none && !step_tornado_carry(&log, part.carrier)) part.carrier = ObjectId::none;
  step_physics(&log);
  if (log.has(Flag4::above_ground)) return;
  log.substate = 0;
  sink_without_ground(log);
}

// 004a73d0
GAME_FUNCTION void step_loose_wood(Object *log) {
  if (log->has(Flag4::above_ground)) return step_flying_log(*log);
  if (log->has(Flag2::ground_changed)) {
    log->position.height -= 80;
    const i16 ground = calc_point_height(log->position.x, log->position.y);
    if (log->position.height <= ground) {
      log->clear(Flag2::ground_changed);
      log->position.height = ground;
    }
  }
  sink_without_ground(*log);
}

/** Other scenery, and outside of network games also guard posts. */
static bool is_in_the_way(const Object &object) {
  if (object.kind == Kind::scenery) return object.scenery_model != SceneryModel::regrowing_tree;
  return object.is(HelperModel::guard_post) && !has(SessionFlag::network_game);
}

static bool can_hold_tree(HalfCell place) {
  const Cell &cell = cell_at(place);
  if (!terrain_of(cell).is(Terrain::land)) return false;
  if (cell.has(CellFlag::scenery) || cell.has(CellFlag::closed) || cell.has(CellFlag::building)) return false;
  if (cell.has(CellFlag::plan) || cell.has(CellFlag::reincarnation_site)) return false;
  for (const Object *object = first_in(cell); object; object = next_in_cell(*object))
    if (is_in_the_way(*object)) return false;
  const MapPoint middle = centre_of_cell(place);
  calc_point_height(middle.x, middle.y);  // nobody uses the answer, but a mod can hook the call
  return !standing_collision(&middle, false);
}

// 004a8440
GAME_FUNCTION u8 find_replant_site(MapPoint *point) {
  const u8 search = start_cell_search(SearchType::rings, 0, 0, search_rings);
  if (search == 0) return false;
  const HalfCell middle = point->half_cell().corner();
  bool is_found = false;
  i32 x, y;
  while (!is_found && next_search_cell(search, &x, &y)) {
    const HalfCell place = middle.moved(2 * x, 2 * y);
    is_found = can_hold_tree(place);
    if (is_found) *point = corner_of_cell(place);
  }
  end_cell_search(search);
  return is_found;
}

/** The new tree has one log of wood. The mark is done then. */
static bool plant_tree(Object &mark) {
  MapPoint point = mark.position.point();
  if (!find_replant_site(&point)) return false;
  const RegrowingTreePart &part = mark.as_regrowing_tree;
  const Position place{point.x, point.y, 0};
  Object *const tree = create_object(Kind(part.kind), part.model, u8(mark.tribe), &place);
  if (!tree) return false;
  tree->as_scenery.growth = type_of_scenery(*tree).growth;
  tree->as_scenery.wood = 0;
  take_wood(tree, wood_per_log, -1);
  remove_object(&mark);
  return true;
}

// 004a8370
GAME_FUNCTION void step_replant(Object *mark) {
  RegrowingTreePart &part = mark->as_regrowing_tree;
  if (--part.turns_left < 1 && !plant_tree(*mark)) part.turns_left = try_again;
}
