// The table of routes. People who go the same way share one.
#include "../buildings/buildings.h"
#include "../vehicles/vehicles.h"
#include "paths.h"

// 004ea3b0
GAME_FUNCTION void attach_route(Object *object, i16 route) {
  take_route(*object, route);
  game_state.routes[route].clear(RouteFlag::reserved);
}

// 004ea400
/** Nobody else may share this route, and it stays when nobody uses it. */
GAME_FUNCTION void attach_reserved_route(Object *object, i16 route) {
  take_route(*object, route);
  game_state.routes[route].set(RouteFlag::reserved);
}

// 004ea460
GAME_FUNCTION void release_route(Object *object) { drop_route(*object); }

// 004ea4c0
/** Middle of the cell of a point. Behind the last point it is the start of the route. */
GAME_FUNCTION void route_point_position(i32 number, i32 step, MapPoint *position) {
  const Route &route = game_state.routes[number];
  const RoutePoint &point = step < route.point_count ? route.points[step] : route.from;
  *position = centre_of_cell(point.place());
}

/** Whether somebody who starts and goes there can use this route too. */
static bool is_shareable(const Route &route, HalfCell from, HalfCell to, bool in_vehicle) {
  if (!route.to.place().is_at(to)) return false;
  if (route.from.place().is_at(from)) return true;
  if (route.has(RouteFlag::has_vehicle_leg) || route.has(RouteFlag::ends_at_balloon) || in_vehicle) return false;
  return distance_round(route.from.x, from.x) < 3 && distance_round(route.from.y, from.y) < 3;
}

// 004ea550
/** A route that is there already, or 0. */
GAME_FUNCTION u16 reusable_person_route(const Object *person, const RoutePoint *from, const RoutePoint *to) {
  const i32 own = person->route;
  if (own != 0 && game_state.routes[own].has(RouteFlag::reserved)) return own;
  const bool in_vehicle = person->person.vehicle != ObjectId::none;
  i32 number = game_state.last_route;
  // It looks at as many records as there are routes in use, holes included. So it does not find them all
  for (i32 left = game_state.routes_in_use; left != 0; left--, number--) {
    if (number < 1) number = most_routes;
    const Route &route = game_state.routes[number];
    if (route.references == 0 || route.has(RouteFlag::reserved) || number == own) continue;
    if (is_shareable(route, from->place(), to->place(), in_vehicle)) return number;
  }
  return 0;
}

// 004ec390
GAME_FUNCTION void age_failed_routes() {
  for (FailedRoute &failed : game_state.failed_routes)
    if (failed.turns != 0) failed.turns--;
}

// 004ec680
/** Forget that there was no way between the ends of this route. */
GAME_FUNCTION void clear_failed_route(i32 number) {
  if (number == 0) return;
  const Route &route = game_state.routes[number];
  for (FailedRoute &failed : game_state.failed_routes)
    if (failed.is(route.from.place(), route.to.place())) failed.turns = 0;
}

static bool has_failed(HalfCell from, HalfCell to) {
  for (const FailedRoute &failed : game_state.failed_routes)
    if (failed.is(from, to)) return true;
  return false;
}

/** For the next 16 turns. It takes the place of the oldest one. */
static void remember_failure(HalfCell from, HalfCell to) {
  FailedRoute *oldest = game_state.failed_routes;
  for (FailedRoute &failed : game_state.failed_routes)
    if (failed.turns < oldest->turns) oldest = &failed;
  oldest->turns = 16;
  oldest->from_x = from.corner().x;
  oldest->from_y = from.corner().y;
  oldest->to_x = to.corner().x;
  oldest->to_y = to.corner().y;
}

/** Move a point on the coast by a cell, against its shore_direction. */
static void leave_coast(MapPoint &point) {
  const u32 angle = shore_direction(&point) * 256 + 1024;
  point = point.moved(sine(angle) * cell_size >> 16, cosine(angle) * cell_size >> 16);
}

RouteEnds correct_ends(Object &person, RouteEnds ends, HalfCell start_place, HalfCell goal_place) {
  const Cell &start_cell = cell_at(start_place), &goal_cell = cell_at(goal_place);
  if (start_cell.has(CellFlag::building)) {
    ends.start_is_moved = true;
    building_outside_point(find(start_cell.building_id()), &ends.start);
  }
  if (goal_cell.has(CellFlag::building)) {
    game_state.path_person = &person;
    if (path_cell_blocked(goal_place.packed())) {
      ends.goal_is_moved = true;
      building_outside_point(find(goal_cell.building_id()), &ends.goal);
    }
  }
  if (person.person.vehicle != ObjectId::none) {
    ends.start_is_moved = true;
    ends.start = find(person.person.vehicle)->position.point();
    return ends;
  }
  if (terrain_of(start_cell).is(Terrain::coast)) {
    ends.start_is_moved = true;
    leave_coast(ends.start);
  }
  if (terrain_of(goal_cell).is(Terrain::coast)) {
    ends.goal_is_moved = true;
    leave_coast(ends.goal);
  }
  return ends;
}

// 004ea6b0
/** The same for a route from cell to cell. */
GAME_FUNCTION void correct_route_endpoints(Object *person, RoutePoint *from, RoutePoint *to) {
  const RouteEnds given{corner_of_cell(from->place()), corner_of_cell(to->place())};
  const RouteEnds ends = correct_ends(*person, given, from->place(), to->place());
  if (!ends.start_is_moved && !ends.goal_is_moved) return;
  from->x = ends.start.half_cell().x;
  from->y = ends.start.half_cell().y;
  to->x = ends.goal.half_cell().x;
  to->y = ends.goal.half_cell().y;
}

// 004ea920
GAME_FUNCTION u16 build_corrected_route(Object *person, const RoutePoint *from, const RoutePoint *to,
                                        u32 turns_aboard) {
  RoutePoint start = *from, goal = *to;
  correct_route_endpoints(person, &start, &goal);
  return build_person_route(person, &start, &goal, turns_aboard);
}

/** A record that nobody uses, or 0. */
static i32 find_free_route() {
  i32 number = game_state.newest_route + 1;
  for (int tries = 0; tries < most_routes; tries++, number++) {
    if (number >= most_routes) number = 1;
    if (game_state.routes[number].references != 0) continue;
    game_state.newest_route = number;
    return number;
  }
  return 0;
}

static bool boards_by_himself(const Object &person) {
  return tribe_of(person.tribe).has(TribeFlag::uses_vehicles) && !person.has(Flag4::stays_ashore) &&
         !person.has(Flag3::never_boards);
}

/** Search a way to a balloon in this range of distances. If there is one, it becomes the goal. */
static bool search_way_to_balloon(Object &person, RoutePoint &from, RoutePoint &to, u32 turns_aboard, i32 nearest,
                                  i32 farthest) {
  const MapPoint start = centre_of_cell(from.place());
  const Position place{start.x, start.y, 0};
  const Object *const balloon = nearest_free_balloon(&person, &place, nearest, farthest);
  if (!balloon) return false;
  const HalfCell cell = balloon->position.point().half_cell();
  RoutePoint goal{cell.x, cell.y, 0, 0};
  if (search_person_path(1, &person, &from, &goal, turns_aboard, false) == 1) return false;
  to = goal;
  return true;
}

/** Copy the answer of the search. A route has room for 23 points. The rest is cut off, and planned anew there. */
static void store_route(Route &route, bool ends_at_balloon) {
  const FoundRoute &found = game_state.found_route;
  route.from = found.from;
  route.to = found.to;
  route.clear(RouteFlag::ends_at_balloon);
  if (ends_at_balloon) route.set(RouteFlag::ends_at_balloon);
  route.clear(RouteFlag::has_vehicle_leg);
  route.point_count = smaller(found.point_count, Route::most_points);
  for (int i = 0; i < route.point_count; i++) {
    route.points[i] = found.points[i];
    if (found.points[i].in_vehicle) route.set(RouteFlag::has_vehicle_leg);
  }
}

/** Further than 5 cells. */
static bool is_worth_a_balloon(const RoutePoint &from, const RoutePoint &to) {
  return half_cell_distance_squared(from.place().packed(), to.place().packed()) > 10 * 10;
}

/** A near balloon comes first, then feet and boats, then a balloon further away. */
static bool search_any_way(Object &person, RoutePoint &from, RoutePoint &to, u32 turns_aboard, bool &ends_at_balloon) {
  ends_at_balloon = boards_by_himself(person) && !is_aboard(person) && is_worth_a_balloon(from, to) &&
                    search_way_to_balloon(person, from, to, turns_aboard, 0, 0x800);
  if (ends_at_balloon) return true;
  if (search_person_path(0, &person, &from, &to, turns_aboard, boards_by_himself(person)) != 1) return true;
  ends_at_balloon = boards_by_himself(person) && search_way_to_balloon(person, from, to, turns_aboard, 0x800, 0x2800);
  return ends_at_balloon;
}

// 004ea970
/** Search a way and store it. Returns the number of the route, or 0. */
GAME_FUNCTION u16 build_person_route(Object *person, RoutePoint *from, RoutePoint *to, u32 turns_aboard) {
  person->clear(Flag4::route_failed);
  if (has_failed(from->place(), to->place())) {
    person->set(Flag4::route_failed);
    return 0;
  }
  const i32 number = find_free_route();
  if (number == 0) return 0;

  game_state.found_route.point_count = 0;
  bool ends_at_balloon;
  if (!search_any_way(*person, *from, *to, turns_aboard, ends_at_balloon)) {
    remember_failure(from->place(), to->place());
    person->set(Flag4::route_failed);
    return 0;
  }
  store_route(game_state.routes[number], ends_at_balloon);
  return number;
}
