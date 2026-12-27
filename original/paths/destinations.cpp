// Where a person wants to go, and the choice of a route there.
#include "../buildings/buildings.h"
#include "../vehicles/vehicles.h"
#include "paths.h"

extern "C" {
  extern const u8 computer_path_searches, player_path_searches;  // per turn and tribe, 0 is no limit
}

// 004e9dd0
/** Walk straight to a point, without a route. */
GAME_FUNCTION void set_direct_person_destination(Object *person, const MapPoint *point) {
  drop_route(*person);
  person->goal = *point;
  person->waypoint = *point;
  turn_to(*person, person->waypoint);
}

// 004e9d80
/** Plan a route to a point, and turn to its first waypoint. */
GAME_FUNCTION void set_planned_person_destination(Object *person, const MapPoint *point) {
  MapPoint goal = *point;
  adjust_vehicle_destination(person, &goal);
  plan_person_destination(person, &goal);
  turn_to(*person, person->waypoint);
}

// 004e9e50
/** Walk to a place in a formation. Goal and waypoint stay. */
GAME_FUNCTION void set_formation_destination(Object *person, const MapPoint *point) { turn_to(*person, *point); }

static bool has_searches_left(TribeId number) {
  const Tribe &tribe = tribe_of(number);
  i32 limit = 0;
  if (tribe.player_type == PlayerType::computer) limit = computer_path_searches;
  if (tribe.player_type == PlayerType::human) limit = player_path_searches;
  return limit == 0 || limit >= game_state.path_searches_of_tribe[i32(number)];
}

static bool wants_route(const Object &person) {
  if (game_state.path_skip_plan) {
    game_state.path_skip_plan = false;
    return false;
  }
  if (has(LevelFlag2::never_plans_routes) || !person.has(Flag2::plans_routes)) return false;
  return person.person.vehicle == ObjectId::none || !person.has(Flag4::boarding);
}

/** Take a shared or a new route. False when there is none. */
static bool plan_route(Object &person) {
  const Cell &own_cell = cell_at(person.position.point().half_cell());
  const HalfCell goal_place = person.goal.half_cell().corner();
  const Cell &goal_cell = cell_at(goal_place);
  // Inside of a building he walks straight
  if (own_cell.building_id() != ObjectId::none && own_cell.building_id() == goal_cell.building_id()) return false;

  MapPoint start = person.position.point(), goal = person.goal;
  bool goal_is_moved = false;
  if (own_cell.has(CellFlag::building)) building_outside_point(find(own_cell.building_id()), &start);
  if (goal_cell.has(CellFlag::building)) {
    game_state.path_person = &person;
    if (path_cell_blocked(goal_place.packed())) {
      goal_is_moved = true;
      building_outside_point(find(goal_cell.building_id()), &goal);
    }
  }
  if (person.person.vehicle != ObjectId::none) {
    start = find(person.person.vehicle)->position.point();
  } else {
    if (terrain_of(own_cell).is(Terrain::coast)) leave_coast(start);
    if (terrain_of(goal_cell).is(Terrain::coast)) {
      goal_is_moved = true;
      leave_coast(goal);
    }
  }
  if (goal_is_moved) person.goal = goal;

  RoutePoint from{start.half_cell().x, start.half_cell().y, 0, 0}, to{goal.half_cell().x, goal.half_cell().y, 0, 0};
  i16 number = reusable_person_route(&person, &from, &to);
  if (number == 0) number = build_person_route(&person, &from, &to, 0);
  person.recovery_counter = 0;
  if (goal_is_moved) person.set(Flag4::goal_was_moved);
  if (number == 0) return false;

  person.clear(Flag2::needs_route);
  drop_route(person);
  take_route(person, number);
  game_state.routes[number].clear(RouteFlag::reserved);
  route_point_position(person.route, person.route_step, &person.waypoint);
  mark_orders_end_at_landing(&person);
  advance_route(&person);
  return true;
}

// 004e9e80
/** Note where a person wants to go, and find a way. Without one he walks straight there. */
GAME_FUNCTION void plan_person_destination(Object *person, const MapPoint *goal) {
  person->goal = *goal;
  const bool plans = wants_route(*person);
  person->clear(Flag4::route_failed);
  if (plans && has_searches_left(person->tribe) && plan_route(*person)) return;
  if (!game_state.routes[person->route].has(RouteFlag::reserved)) drop_route(*person);
  person->waypoint = person->goal;
}

// 004ea300
/**
 * A player who gives an order to people in a boat means the boat too. They forget it on landing if they cannot
 * get out here, or if their route does not begin on board.
 */
GAME_FUNCTION void mark_orders_end_at_landing(Object *person) {
  if (!person->has(Flag4::ordered_without_shift)) return;
  bool forgets = false;
  if (is_aboard(*person) && !person->has(Flag2::airborne) && person->route != 0) {
    const Route &route = game_state.routes[person->route];
    const RoutePoint &first = route.point_count == 0 ? route.from : route.points[0];
    forgets = !vehicle_boardable(find(person->person.vehicle)) || !first.in_vehicle;
  }
  if (forgets) person->set(Flag2::forgets_orders_on_landing);
  else person->clear(Flag2::forgets_orders_on_landing);
}

/** A balloon can stop anywhere, a boat only on water. */
static bool can_stop_at(const Object &vehicle, HalfCell place) {
  return type_of_vehicle(vehicle).flies() || terrain_of(cell_at(place)).is(Terrain::water);
}

static bool is_reserved(PackedCell cell) {
  i32 left = game_state.landing_reservation_count;
  for (const LandingReservation *reservation = game_state.landing_reservations; left > 0; reservation++) {
    if (reservation->turns == 0) continue;
    if (reservation->cell == cell) return true;
    left--;
  }
  return false;
}

static void reserve_landing(PackedCell cell) {
  if (game_state.landing_reservation_count >= most_landing_reservations) return;
  for (LandingReservation &reservation : game_state.landing_reservations) {
    if (reservation.turns != 0) continue;
    game_state.landing_reservation_count++;
    reservation.turns = 1;
    reservation.cell = cell;
    return;
  }
}

// 004ec3f0
/** Two vehicles must not stop in the same cell. So take the nearest free one, and reserve it. */
GAME_FUNCTION void adjust_vehicle_destination(Object *person, MapPoint *destination) {
  if (person->person.vehicle == ObjectId::none) return;
  const Object &vehicle = *find(person->person.vehicle);
  const HalfCell middle = destination->half_cell().corner();
  if (!can_stop_at(vehicle, middle)) return;
  const u8 search = start_cell_search(SearchType::rings, 0, 0, 32);
  if (search == 0) return;
  i32 x, y;
  while (next_search_cell(search, &x, &y)) {
    const HalfCell place = middle.moved(2 * x, 2 * y);
    if (!can_stop_at(vehicle, place) || !vehicle_cell_free(place.packed(), &vehicle)) continue;
    if (is_reserved(place.packed())) continue;
    *destination = centre_of_cell(place);
    reserve_landing(place.packed());
    break;
  }
  end_cell_search(search);
}

// 004ec3b0
GAME_FUNCTION void step_landing_reservations() {
  i32 left = game_state.landing_reservation_count;
  for (LandingReservation *reservation = game_state.landing_reservations; left > 0; reservation++) {
    if (reservation->turns == 0) continue;
    left--;
    if (--reservation->turns == 0) game_state.landing_reservation_count--;
  }
}

// 004ec630
/** Move a point on the coast along its shore_direction. */
GAME_FUNCTION void move_point_inland(MapPoint *point, i16 distance) {
  const u32 angle = (shore_direction(point) & 7) * 256;
  *point = point->moved(sine(angle) * distance >> 16, cosine(angle) * distance >> 16);
}
