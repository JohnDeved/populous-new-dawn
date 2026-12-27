// From waypoint to waypoint, with everything that boats and balloons add to it.
#include "paths/paths.h"
#include "people/people.h"
#include "vehicles/vehicles.h"

// How near is near enough, on each axis
constexpr i32 waypoint_reach = 224;
constexpr i32 vehicle_reach = 576;  // to board, to leave and to land
constexpr i32 landing_reach = 640;  // from here the boat turns to its landing place

/** How a part of the route is done. */
enum class Leg : u8 { none, on_foot, by_boat, by_balloon };

/** What a person does when he reaches the next point. */
enum class Action : u8 { go_on, board_boat, board_balloon, leave_vehicle, land };

/** Where a person stands on his route. */
struct RouteStage {
  Action action = Action::go_on;
  Leg next_leg = Leg::none;
  bool skips_shore = false;  // on foot before a boat leg he goes to the point in the boat at once
  bool is_last = false;      // no point comes after this one
  i32 step = 0;
  i32 reach = vehicle_reach;
};

static Leg leg_to(const RoutePoint &point) { return point.in_vehicle ? Leg::by_boat : Leg::on_foot; }

static const RoutePoint &point_of(const Route &route, i32 step) {
  return route.point_count == 0 ? route.from : route.points[step];
}

static bool is_last_step(const Route &route, i32 step) { return step >= route.point_count - 1; }

/** The original takes the bytes of the point for a distance here, by mistake. */
static i32 bytes_of(const RoutePoint &point) {
  return point.x | point.y << 8 | point.in_vehicle << 16 | point.unused << 24;
}

static void plan_passenger(RouteStage &stage, Leg leg, const RoutePoint &point) {
  if (leg == Leg::on_foot) stage.action = Action::leave_vehicle;
  else if (leg == Leg::by_balloon) stage.reach = bytes_of(point);
  else if (stage.next_leg == Leg::by_boat) stage.reach = waypoint_reach;
  else stage.action = Action::land;
}

static void plan_walker(RouteStage &stage, Leg leg) {
  if (leg == Leg::by_boat) {
    stage.action = Action::board_boat;
  } else if (leg == Leg::by_balloon) {
    stage.action = Action::board_balloon;
  } else if (stage.next_leg == Leg::by_boat) {
    stage.action = Action::board_boat;
    stage.skips_shore = true;
    stage.step++;
  } else {
    stage.reach = waypoint_reach;
  }
}

static RouteStage find_stage(const Object &person, const Route &route, bool is_passenger) {
  RouteStage stage;
  stage.step = person.route_step;
  const RoutePoint &point = point_of(route, stage.step);
  Leg leg = leg_to(point);
  if (!is_last_step(route, stage.step)) stage.next_leg = leg_to(route.points[stage.step + 1]);
  else if (route.has(RouteFlag::ends_at_balloon)) leg = Leg::by_balloon;
  if (is_passenger) plan_passenger(stage, leg, point);
  else plan_walker(stage, leg);
  stage.is_last = is_last_step(route, stage.step);
  return stage;
}

/** Distance on one axis. Across the edge of the map it is 1 too short. */
static i32 axis_distance(u16 a, u16 b) {
  const i32 straight = distance(i16(a), i16(b));
  return straight > 0x7fff ? 0xffff - straight : straight;
}

static bool is_within(MapPoint a, MapPoint b, i32 reach) {
  return axis_distance(a.x, b.x) <= reach && axis_distance(a.y, b.y) <= reach;
}

static void plan_again(Object &vehicle) {
  for (i32 seat = 0; seat < type_of_vehicle(vehicle).seats; seat++)
    if (Object *const passenger = find_living(vehicle.as_vehicle.seats[seat])) passenger->set(Flag2::needs_route);
}

/** Something has closed the landing place. If it is the end of the route, look for another one near it. */
static void look_for_landing(Object &person, Object &vehicle, const MapPoint &place, bool is_last) {
  MapPoint found;
  if (is_last && find_boat_landing(&vehicle, &place, &found)) person.goal = found;
  plan_again(vehicle);
}

/** On the way, now and then ask whether the vehicle or the landing place is still there. */
static void check_way(Object &person, Object *vehicle, const RouteStage &stage, const MapPoint &place) {
  if (!vehicle) {
    if (person.counter % 16 == 0 && !route_vehicle_available(&person)) person.set(Flag2::needs_route);
  } else if (stage.action == Action::land && person.counter % 4 == 0 && !vehicle_can_float(vehicle, &place)) {
    look_for_landing(person, *vehicle, place, stage.is_last);
  }
}

/** Head for the point of the route that the person has now. */
static void go_to_route_point(Object &person) {
  person.waypoint = centre_of_cell(game_state.routes[person.route].points[person.route_step].place());
  turn_to(person, person.waypoint);
}

static void board(Object &person, const RouteStage &stage, const MapPoint &place) {
  const Cell &cell = cell_at(place.half_cell());
  const bool is_boat = stage.action == Action::board_boat;
  Object *const vehicle = is_boat ? boarding_boat(&person, &cell) : boarding_balloon(&person, &cell);
  if (!vehicle || !board_vehicle(&person, vehicle)) person.set(Flag2::needs_route);
  if (person.has(Flag2::needs_route)) return;
  if (!stage.is_last) {
    person.route_step += stage.skips_shore ? 2 : 1;
    go_to_route_point(person);
    return;
  }
  if (is_boat && !person.goal.half_cell().is_at(place.half_cell())) {
    person.set(Flag2::needs_route);
    return;
  }
  drop_route(person);
  person.waypoint = person.goal;
}

/** The passengers who share his route go where he goes. */
static void lead_passenger(Object &passenger, const Object &person) {
  passenger.route_step = person.route_step;
  passenger.waypoint = person.waypoint;
  turn_to(passenger, person.waypoint);
}

static void leave_vehicle_together(Object &person, Object &vehicle, const Route &route, const RouteStage &stage) {
  person.route_step++;
  const i32 exit_step = stage.next_leg == Leg::on_foot ? stage.step + 1 : stage.step;
  const MapPoint wanted = centre_of_cell(route.points[exit_step].place());
  MapPoint exit = wanted;
  if (standing_collision(&wanted, true)) find_vehicle_exit(&vehicle, &exit);
  person.waypoint = exit;

  const ObjectId *const seats = vehicle.as_vehicle.seats;
  const i32 seat_count = type_of_vehicle(vehicle).seats;
  const i16 shared = person.route;
  for (i32 seat = 0; seat < seat_count; seat++) {
    Object *const passenger = find_living(seats[seat]);
    if (passenger && passenger->route == shared) lead_passenger(*passenger, person);
  }

  // They stay aboard and forget what they wanted
  if (person.has(Flag2::forgets_orders_on_landing)) {
    for (i32 seat = 0; seat < seat_count; seat++) {
      Object *const passenger = find_living(seats[seat]);
      if (!passenger || !passenger->has(Flag2::forgets_orders_on_landing)) continue;
      drop_route(*passenger);
      clear_person_orders(passenger);
    }
    return;
  }

  // Until nobody who shares his route is left aboard
  bool has_launched;
  do {
    has_launched = false;
    for (i32 seat = 0; seat < seat_count; seat++) {
      Object *const passenger = find_living(seats[seat]);
      if (!passenger) continue;
      if (passenger->route == person.route) {
        has_launched = true;
        launch_vehicle_person(&vehicle, passenger, &exit);
      } else {
        passenger->set(Flag2::needs_route);
      }
    }
  } while (has_launched);
}

/** At the last point: the route is done, or planned again if it does not end at the goal. */
static void finish_route(Object &person, Object *vehicle, const Route &route, MapPoint place) {
  HalfCell end = person.goal.half_cell();
  if (vehicle) {
    if (!vehicle_can_float(vehicle, &place)) return look_for_landing(person, *vehicle, place, true);
    end = (route.point_count == 0 ? route.to : route.points[route.point_count - 1]).place();
  }
  if (!place.half_cell().is_in_cell_of(end)) {
    person.set(Flag2::needs_route);
    return;
  }
  drop_route(person);
  if (vehicle) person.goal = place;
  person.waypoint = person.goal;
  turn_to(person, person.waypoint);
}

/** What the person has decided holds for all who came with him. */
static void tell_passengers(const Object &person, Object &vehicle) {
  for (i32 seat = 0; seat < type_of_vehicle(vehicle).seats; seat++) {
    Object *const passenger = find_living(vehicle.as_vehicle.seats[seat]);
    if (!passenger) continue;
    if (person.has(Flag2::needs_route)) passenger->set(Flag2::needs_route);
    else if (person.route == 0) drop_route(*passenger);
    else if (passenger->route == person.route) lead_passenger(*passenger, person);
  }
}

/** While a boat comes near its landing place, the flags tell the vehicle how to stop. */
static void approach_landing(Object &vehicle, MapPoint place) {
  const MapPoint position = vehicle.position.point();
  if (!is_within(position, place, landing_reach)) return;
  vehicle.turn_to = place;
  vehicle.as_vehicle.set(NavigationFlag::at_landing);
  if (position.half_cell().is_in_cell_of(place.half_cell())) vehicle.as_vehicle.set(NavigationFlag::in_landing_cell);
}

// 004eadc0
GAME_FUNCTION void advance_route(Object *person) {
  if (person->route == 0 || person->has(Flag2::airborne)) return;
  const Route &route = game_state.routes[person->route];
  Object *const vehicle = is_aboard(*person) ? find(person->as_person.vehicle) : nullptr;
  const RouteStage stage = find_stage(*person, route, vehicle != nullptr);
  const MapPoint place = centre_of_cell(point_of(route, stage.step).place());
  const MapPoint position = vehicle ? vehicle->position.point() : person->position.point();
  if (vehicle) {
    vehicle->as_vehicle.clear(NavigationFlag::at_landing);
    vehicle->as_vehicle.clear(NavigationFlag::in_landing_cell);
    if (stage.action == Action::land) approach_landing(*vehicle, place);
  }
  if (!is_within(position, place, stage.reach)) return check_way(*person, vehicle, stage, place);

  switch (stage.action) {
    case Action::board_boat:
    case Action::board_balloon: return board(*person, stage, place);
    case Action::leave_vehicle: return leave_vehicle_together(*person, *vehicle, route, stage);
    case Action::land:
    case Action::go_on: break;
  }
  if (stage.is_last) {
    finish_route(*person, vehicle, route, place);
  } else {
    person->route_step++;
    go_to_route_point(*person);
  }
  if (vehicle) tell_passengers(*person, *vehicle);
}

/** Distance on one axis that forgets that the world is round. */
static bool is_near_on_axis(u16 a, u16 b) { return distance(i16(a), i16(b)) < 1040; }

// 004eb9a0
GAME_FUNCTION void arrive_with_vehicle(Object *vehicle, Object *person) {
  vehicle->as_vehicle.clear(NavigationFlag::at_landing);
  if (!is_near_on_axis(person->waypoint.x, vehicle->position.x)) return;
  if (!is_near_on_axis(person->waypoint.y, vehicle->position.y)) return;
  if (!person->has(Flag4::works_from_vehicle)) {
    launch_vehicle_person(vehicle, person, &person->goal);
  } else if (vehicle_can_land(vehicle, &person->waypoint)) {
    vehicle->as_vehicle.set(NavigationFlag::at_landing);
  } else if (!find_vehicle_landing(vehicle, &person->goal, &person->waypoint, 0)) {
    for (i32 seat = 0; seat < type_of_vehicle(*vehicle).seats; seat++)
      if (Object *const passenger = find_living(vehicle->as_vehicle.seats[seat])) passenger->set(Flag2::restarts_state);
  }
}

// 004ebab0
// For a balloon the original asks for a boat too
GAME_FUNCTION u8 route_vehicle_available(const Object *person) {
  const Route &route = game_state.routes[person->route];
  const auto has_boat = [&](const RoutePoint &point) {
    return boarding_boat(person, &cell_at(point.place())) != nullptr;
  };
  if (!route.has(RouteFlag::has_vehicle_leg)) {
    if (!route.has(RouteFlag::ends_at_balloon)) return true;
    return has_boat(point_of(route, route.point_count - 1));
  }
  if (route.point_count == 0) return !route.from.in_vehicle || has_boat(route.from);
  for (i32 step = person->route_step; step < route.point_count; step++)
    if (route.points[step].in_vehicle) return has_boat(route.points[step]);
  return true;
}
