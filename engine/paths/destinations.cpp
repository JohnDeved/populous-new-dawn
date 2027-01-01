// Where a person wants to go, and the choice of a route there.
#include "orders/orders.h"
#include "paths/paths.h"
#include "vehicles/vehicles.h"

// 004e9dd0
HOOKABLE void set_direct_person_destination(Object *person, const MapPoint *point) {
  drop_route(*person);
  person->goal = *point;
  person->waypoint = *point;
  turn_to(*person, person->waypoint);
}

// 004e9d80
HOOKABLE void set_planned_person_destination(Object *person, const MapPoint *point) {
  MapPoint goal = *point;
  adjust_vehicle_destination(person, &goal);
  plan_person_destination(person, &goal);
  turn_to(*person, person->waypoint);
}

// 004e9e50
HOOKABLE void set_formation_destination(Object *person, const MapPoint *point) { turn_to(*person, *point); }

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
  return person.as_person.vehicle == ObjectId::none || !person.has(Flag4::boarding);
}

/**
 * In a crowd hundreds set out after an enemy in each turn. So many of a tribe get a new route, and the others go straight
 * on. The enemy stands before them, as a rule. Who does not get there asks again. All who were sent somewhere get theirs.
 */
constexpr i32 crowd_searches = 40;

static bool goes_straight_on(const Object &person) {
  if (!has(SessionFlag2::crowd) || game_state.path_searches_of_tribe[i32(person.tribe)] <= crowd_searches) return false;
  const Order *const order = current_order(person);
  return order && order->is(OrderCommand::attack_area_by_itself);
}

/** Take a shared or a new route. False when there is none. */
static bool plan_route(Object &person) {
  const Cell &own_cell = cell_of(person);
  const HalfCell goal_place = person.goal.half_cell().corner();
  const Cell &goal_cell = cell_at(goal_place);
  // Inside of a building he walks straight
  if (own_cell.building_id() != ObjectId::none && own_cell.building_id() == goal_cell.building_id()) return false;

  const RouteEnds ends =
      correct_ends(person, {person.position.point(), person.goal}, person.position.point().half_cell(), goal_place);
  if (ends.goal_is_moved) person.goal = ends.goal;
  const HalfCell start = ends.start.half_cell(), goal = ends.goal.half_cell();
  RoutePoint from{start.x, start.y, 0, 0}, to{goal.x, goal.y, 0, 0};
  i16 number = reusable_person_route(&person, &from, &to);
  if (number == 0 && !goes_straight_on(person)) number = build_person_route(&person, &from, &to, 0);
  person.recovery_counter = 0;
  if (ends.goal_is_moved) person.set(Flag4::goal_was_moved);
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
HOOKABLE void plan_person_destination(Object *person, const MapPoint *goal) {
  person->goal = *goal;
  const bool plans = wants_route(*person);
  person->clear(Flag4::route_failed);
  if (plans && has_searches_left(person->tribe) && plan_route(*person)) return;
  if (!game_state.routes[person->route].has(RouteFlag::reserved)) drop_route(*person);
  person->waypoint = person->goal;
}

// 004ea300
HOOKABLE void mark_orders_end_at_landing(Object *person) {
  if (!person->has(Flag4::ordered_without_shift)) return;
  bool forgets = false;
  if (is_aboard(*person) && !person->has(Flag2::airborne) && person->route != 0) {
    const Route &route = game_state.routes[person->route];
    const RoutePoint &first = route.point_count == 0 ? route.from : route.points[0];
    forgets = !vehicle_boardable(find(person->as_person.vehicle)) || !first.in_vehicle;
  }
  if (forgets) person->set(Flag2::forgets_orders_on_landing);
  else person->clear(Flag2::forgets_orders_on_landing);
}

/** A balloon can stop anywhere, a boat only on water. */
static bool can_stop_at(bool flies, HalfCell place) { return flies || terrain_of(cell_at(place)).is(Terrain::water); }

/** Whether one of the `count` reservations is for this cell. There may be free places between them. */
static bool is_reserved(PackedCell cell, i32 count) {
  const LandingReservation *reservation = game_state.landing_reservations;
  for (i32 seen = 0; seen < count; reservation++) {
    if (reservation->turns == 0) continue;
    if (reservation->cell == cell) return true;
    seen++;
  }
  return false;
}

static void reserve_landing(PackedCell cell) {
  for (LandingReservation &reservation : game_state.landing_reservations) {
    if (reservation.turns != 0) continue;
    game_state.landing_reservation_count++;
    reservation.turns = 1;
    reservation.cell = cell;
    return;
  }
}

// 004ec3f0
HOOKABLE void adjust_vehicle_destination(Object *person, MapPoint *destination) {
  if (person->as_person.vehicle == ObjectId::none) return;
  const Object &vehicle = *find(person->as_person.vehicle);
  const HalfCell middle = destination->half_cell().corner();
  const bool flies = type_of_vehicle(vehicle).flies();
  if (!can_stop_at(flies, middle)) return;
  const u8 search = start_cell_search(SearchType::rings, 0, 0, 32);
  if (search == 0) return;
  const i32 reservations = game_state.landing_reservation_count;
  i32 x, y;
  while (next_search_cell(search, &x, &y)) {
    const HalfCell place = middle.moved(2 * x, 2 * y);
    if (!can_stop_at(flies, place) || !vehicle_cell_free(place.packed(), &vehicle)) continue;
    if (is_reserved(place.packed(), reservations)) continue;
    *destination = centre_of_cell(place);
    if (reservations < most_landing_reservations) reserve_landing(place.packed());
    break;
  }
  end_cell_search(search);
}

// 004ec3b0
HOOKABLE void step_landing_reservations() {
  const i32 count = game_state.landing_reservation_count;
  LandingReservation *reservation = game_state.landing_reservations;
  for (i32 seen = 0; seen < count; reservation++) {
    if (reservation->turns == 0) continue;
    seen++;
    if (--reservation->turns == 0) game_state.landing_reservation_count--;
  }
}

// 004ec630
HOOKABLE void move_point_to_water(MapPoint *point, i16 distance) {
  const u16 way = shore_direction(point) * 256;
  *point = moved_toward(*point, way, distance);
}
