// Boats and balloons on their way. The person on the first seat steers, along his route.
#include "vehicles/vehicles.h"

#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/paths.h"
#include "people/people.h"

/** After a hit a vehicle goes on with three quarters of its speed. */
static i16 speed_after_hit(i32 speed) { return speed * 24 / 32; }

// Boats

/** A step of a boat, and what is in the way. */
struct BoatStep {
  Position to;
  Obstacle obstacle;
};

/** With `keeps_cell` the boat has arrived and must stay in the cell where it lands. */
static BoatStep try_step(const Object &boat, i32 speed, bool keeps_cell) {
  BoatStep step{moved_toward(boat.position, boat.heading, speed), Obstacle::none};
  step.obstacle = Obstacle(boat_step_blocked(&boat, &step.to));
  const bool stays = step.to.point().half_cell().is_in_cell_of(boat.turn_to.half_cell());
  if (step.obstacle == Obstacle::none && keeps_cell && !stays) step.obstacle = Obstacle::shore;
  return step;
}

/** A free way, first straight on, then to both sides in turn. If there is none, the last that was tried. */
static i32 find_free_heading(const Object &boat, const Position &from) {
  constexpr i32 most_tries = 16;
  for (i32 number = 1, side = 1;; number++, side = -side) {
    const i32 heading = (boat.angle + number / 2 * side * 128) & 2047;
    const Position to = moved_toward(from, heading, boat.speed);
    if (!boat_step_blocked(&boat, &to) || number == most_tries) return heading;
  }
}

/** Something is in the way: turn to the free side for some turns. `from` is where the boat is about to be. */
static void begin_avoiding(Object &boat, const Position &from, Obstacle obstacle) {
  boat.heading = boat.angle;
  const i32 free = find_free_heading(boat, from);
  const i32 side = free == i16(boat.heading) ? 1 : -shorter_turn(boat.heading, free);
  boat.as_vehicle.avoid_turn = side * 68;
  boat.speed = speed_after_hit(boat.speed);
  if (obstacle != Obstacle::not_sailable) return;
  boat.as_vehicle.blocked_steps = 0;
  const MapPoint here = boat.position.point();
  const bool is_near_goal = calc_distance_toroidal(&here, &boat.turn_to) <= 8 * cell_size;
  boat.as_vehicle.collision_timer = is_near_goal ? 38 : 12;
}

/** Move by one step, or by half of it and so on until the shore is not in the way any more. */
static void sail(Object &boat, bool keeps_cell) {
  i32 speed = boat.speed;
  BoatStep step = try_step(boat, speed, keeps_cell);
  const Obstacle obstacle = step.obstacle;
  if (obstacle == Obstacle::none) {
    boat.as_vehicle.avoid_turn = 0;
  } else {
    if (obstacle == Obstacle::not_sailable && boat.as_vehicle.collision_timer == 0) {
      boat.as_vehicle.blocked_steps = 0;
      boat.as_vehicle.avoid_turn = 0;
    }
    while (step.obstacle == Obstacle::shore && speed > 0) {
      speed /= 2;
      step = try_step(boat, speed, keeps_cell);
    }
    if (keeps_cell) {
      boat.as_vehicle.avoid_turn = 0;
      boat.speed = speed;
    } else if (boat.as_vehicle.avoid_turn == 0) {
      begin_avoiding(boat, step.to, obstacle);
    }
  }
  // It goes there even if something is in the way
  move_object(&boat, &step.to);
}

/** The heading is where a boat goes, the angle where its bow points. The bow follows more slowly. */
static void steer(Object &boat, const Object &driver) {
  if (!boat.as_vehicle.has(NavigationFlag::at_landing)) {
    const u16 wanted = direction_to(boat.position.point(), driver.waypoint);
    const i32 heading_turn = larger(angle_between(wanted, boat.heading) * 7 / 32, 17);
    boat.heading = turned(boat.heading, wanted, heading_turn);
    const i32 angle_turn = larger(angle_between(wanted, boat.angle) * 10 / 32, 11);
    boat.angle = turned(boat.angle, wanted, angle_turn);
    return;
  }
  // It lands with its stern to the water
  const i32 shore = shore_direction(&boat.turn_to);
  u32 bow = shore < 0 ? boat.heading : ((shore + 4) & 7) * 256;
  const MapPoint goal = moved_toward(boat.turn_to, bow, 272);
  if (shore < 0) bow = (bow + 170) & 2047;
  boat.heading = turned(boat.heading, direction_to(boat.position.point(), goal), 79);
  boat.angle = turned(boat.angle, bow, 56);
}

/** Turn away from an obstacle, and say whether that has taken so long that the crew needs new routes. */
static bool avoid(Object &boat) {
  VehiclePart &part = boat.as_vehicle;
  boat.heading = boat.angle = (boat.heading + part.avoid_turn) & 2047;
  const bool needs_routes =
      part.collision_timer == 0 && part.replan_delay == 0 && (part.blocked_steps == 0 || part.blocked_steps > 24);
  if (needs_routes) part.blocked_steps = 0;
  part.blocked_steps++;
  return needs_routes;
}

/** A boat that turns leans outward. */
static void lean(Object &boat) {
  if (boat.angle == boat.heading || boat.speed == 0) return;
  boat.clear(RenderFlag::stays_level);
  const i32 lean = limited(angle_between(boat.angle, boat.heading) / 2, 0, 170);
  boat.as_vehicle.roll = shorter_turn(boat.angle, boat.heading) * lean & 2047;
}

static void ask_for_routes(Object &boat) {
  boat.as_vehicle.replan_delay = 32;
  for (i32 seat = 0; seat < type_of_vehicle(boat).seats; seat++) {
    Object *const passenger = find_living(boat.as_vehicle.seats[seat]);
    if (passenger && passenger->route != 0) passenger->set(Flag2::needs_route);
  }
}

static void sail_with_driver(Object &boat, Object &driver) {
  VehiclePart &part = boat.as_vehicle;
  if (part.blocked_steps != 0 && boat.counter % 8 == 0) part.blocked_steps--;
  if (part.replan_delay != 0) part.replan_delay--;
  sail(boat, part.has(NavigationFlag::at_landing) && part.has(NavigationFlag::in_landing_cell));
  bool needs_routes = false;
  if (part.avoid_turn == 0) steer(boat, driver);
  else needs_routes = avoid(boat);
  lean(boat);
  if (has(LevelFlag::fog) && driver.tribe == player_tribe) reveal_ahead(driver, boat);
  if (needs_routes) ask_for_routes(boat);
  else advance_route(&driver);
}

/** An empty boat goes straight on, or along the shore where it has landed. */
static void sail_alone(Object &boat) {
  boat.as_vehicle.blocked_steps = 0;
  const bool at_landing = boat.as_vehicle.has(NavigationFlag::at_landing);
  boat.heading = at_landing ? coast_heading(&boat.turn_to, boat.angle) : boat.angle;
  const Position to = moved_toward(boat.position, boat.heading, boat.speed);
  if (!boat_step_blocked(&boat, &to)) move_object(&boat, &to);
}

// 004e7fb0
GAME_FUNCTION void step_boat_physics(Object *boat) {
  boat->set(RenderFlag::stays_level);
  boat->set(Flag3::measures_velocity);
  if (boat->has(Flag2::frozen)) return;
  if (boat->speed > 1) {
    if (Object *const driver = find_living(boat->as_vehicle.seats[0])) sail_with_driver(*boat, *driver);
    else sail_alone(*boat);
  }
  if (boat->push_height == 0) boat->position.height = calc_point_height(boat->position.x, boat->position.y);
}

// Balloons

static Object *find_other_balloon(const Object &balloon, HalfCell place) {
  for (Object *o = first_in(cell_at(place)); o; o = next_in_cell(*o)) {
    const bool is_free = o->kind == Kind::vehicle && o != &balloon && o->as_vehicle.collision_timer == 0;
    if (is_free && type_of_vehicle(*o).flies()) return o;
  }
  return nullptr;
}

/** Bounce off another balloon: away from it, but not straight. */
static void begin_bounce(Object &balloon, const Position &place) {
  balloon.as_vehicle.clear(NavigationFlag::bounces);
  balloon.speed = speed_after_hit(balloon.speed);
  const Object *const other = find_other_balloon(balloon, place.point().half_cell());
  i32 heading;
  if (other) {
    const i32 away = direction_to(other->position.point(), balloon.position.point());
    heading = away + (next_random(game_state.random) & 1 ? 256 : -256);
  } else {
    heading = next_random(game_state.random);
  }
  balloon.as_vehicle.avoid_turn = heading & 2047;
}

static void fly_to_waypoint(Object &balloon, const Object &driver, Position &place) {
  VehiclePart &part = balloon.as_vehicle;
  const u16 wanted = direction_to(balloon.position.point(), driver.waypoint);
  if (!part.has(NavigationFlag::follows_goal)) {
    place = moved_toward(place, balloon.heading, balloon.speed);
    if (balloon_step_blocked(&balloon, &place)) {
      part.collision_timer = 9;
      part.set(NavigationFlag::bounces);
    }
    move_object(&balloon, &place);
  }
  if (driver.waypoint.half_cell().is_in_cell_of(balloon.position.point().half_cell())) return;
  balloon.heading = balloon.angle = turned(balloon.angle, wanted, movement_of(balloon).turn_rate);
}

static void fly_with_driver(Object &balloon, const Object &driver) {
  VehiclePart &part = balloon.as_vehicle;
  Position place = balloon.position;
  if (part.collision_timer == 0) fly_to_waypoint(balloon, driver, place);
  // The turn of a hit moves the balloon twice
  if (part.collision_timer != 0) {
    if (part.has(NavigationFlag::bounces)) begin_bounce(balloon, place);
    place = moved_toward(place, part.avoid_turn, balloon.speed);
    move_object(&balloon, &place);
  }
  if (has(LevelFlag::fog) && driver.tribe == player_tribe) reveal_ahead(driver, balloon);
}

static void fly_alone(Object &balloon) {
  const Position to = moved_toward(balloon.position, balloon.heading, balloon.speed);
  const MapPoint point = to.point();
  if (vehicle_can_land(&balloon, &point)) move_object(&balloon, &to);
  else balloon.speed = 0;
}

// 004e89a0
GAME_FUNCTION void step_balloon_physics(Object *balloon) {
  balloon->set(RenderFlag::stays_level);
  if (balloon->has(Flag2::frozen)) return;
  if (balloon->speed > 1) {
    if (const Object *const driver = find_living(balloon->as_vehicle.seats[0])) fly_with_driver(*balloon, *driver);
    else fly_alone(*balloon);
  }
  adjust_balloon_height(balloon);
}

/** The height that the next steps ask for. */
static i32 height_ahead(const Object &balloon) {
  Position place = balloon.position;
  if (balloon.as_vehicle.has(NavigationFlag::follows_goal) || balloon.speed == 0)
    return balloon_height(&balloon, &place);
  i32 highest = 0;
  for (i32 step = 0; step < 3; step++) {
    place = moved_toward(place, balloon.heading, i16(balloon.speed * 2));
    highest = larger(highest, balloon_height(&balloon, &place));
  }
  return highest;
}

// 004e8f00
GAME_FUNCTION void adjust_balloon_height(Object *balloon) {
  const i32 climb = height_ahead(*balloon) - balloon->position.height;
  if (climb == 0) return;
  const i32 most = climb > 0 ? movement_of(*balloon).climb_limit : movement_of(*balloon).sink_limit;
  if (absolute(climb) <= most) {
    balloon->position.height += climb;
    balloon->as_vehicle.clear(NavigationFlag::follows_goal);
  } else {
    balloon->position.height += climb > 0 ? most : -most;
    balloon->as_vehicle.set(NavigationFlag::has_moved);
  }
}

// 004e8900
GAME_FUNCTION void coast_vehicle(Object *vehicle) {
  const Position to = moved_toward(vehicle->position, vehicle->heading, vehicle->speed);
  const bool is_blocked =
      type_of_vehicle(*vehicle).flies() ? balloon_step_blocked(vehicle, &to) : boat_step_blocked(vehicle, &to);
  if (!is_blocked) move_object(vehicle, &to);
}
