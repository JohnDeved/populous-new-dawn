// One turn of a boat or balloon, by its state.
#include "vehicles/vehicles.h"

#include "buildings/buildings.h"
#include "effects/effects.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "paths/paths.h"
#include "people/people.h"
#include "sound/sound.h"
#include "world/world.h"

constexpr u16 balloon_breaks_sound = 0x4c;
constexpr u16 boat_breaks_sound = 0x4d;
constexpr u16 balloon_sound = 0x4e;
constexpr u16 boat_sound = 0x4f;
constexpr u16 while_it_moves = 0x40;

constexpr u8 vehicle_draw_type = 2;
constexpr i32 slide_step = 12;

static void stop(Object &vehicle) { vehicle.velocity_x = vehicle.velocity_y = vehicle.velocity_height = 0; }

static bool is_boat(const Object &vehicle) {
  return vehicle.vehicle_model == VehicleModel::boat || vehicle.vehicle_model == VehicleModel::second_boat;
}

static bool is_balloon(const Object &vehicle) {
  return vehicle.vehicle_model == VehicleModel::balloon || vehicle.vehicle_model == VehicleModel::second_balloon;
}

// 004631b0
GAME_FUNCTION void init_vehicle(Object *vehicle) {
  const CreationArgs *const args = take_creation_args(*vehicle);
  if (args && args->values[0] != 0) vehicle->as_vehicle.set(NavigationFlag::keeps_first_place);
  vehicle->set(Flag4::can_be_pushed);
  vehicle->set(Flag3::ignores_ground_change);
  vehicle->set(Flag3::measures_velocity);
  if (is_boat(*vehicle)) {
    boat_count++;
  } else if (is_balloon(*vehicle)) {
    balloon_count++;
    vehicle->as_vehicle.set(NavigationFlag::keeps_first_place);
  } else {
    return;
  }
  place_new_vehicle(vehicle);
  vehicle->physics = u8(is_boat(*vehicle) ? Movement::boat : Movement::balloon);
  vehicle->set(RenderFlag::casts_shadow);
  enter_state(*vehicle, type_of_vehicle(*vehicle).rest_state);
}

// 00463ba0
GAME_FUNCTION void place_new_vehicle(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  part.crew_tribe = vehicle->tribe;
  MapPoint place = vehicle->position.point();
  if (!part.has(NavigationFlag::keeps_first_place)) {
    find_vehicle_landing(vehicle, &place, &place, nullptr);
    vehicle->position.x = place.x;
    vehicle->position.y = place.y;
  }
  insert_object_in_cell(vehicle, &place);
  place_on_ground(*vehicle);
  vehicle->angle = heading_along_shore(place, 0);
  const VehicleType &type = type_of_vehicle(*vehicle);
  set_object_model(&vehicle->sprite, vehicle_draw_type, type.mesh);
  part.set(NavigationFlag::is_new);
  part.life = type.life;
  vehicle->set(RenderFlag::can_be_picked);
}

/** All jump out to the same side, and wait there for what comes next. */
static void throw_out_crew(Object &vehicle) {
  MapPoint exit;
  find_vehicle_exit(&vehicle, &exit);
  while (vehicle.as_vehicle.passenger_count != 0) {
    Object *const person = launch_vehicle_person(&vehicle, nullptr, &exit);
    if (!person) continue;
    MapPoint anchor = person->position.point();
    move_point_out_of_building(person, &anchor);
    set_person_anchor(person, &anchor);
    person->set(Flag2::restarts_state);
  }
}

/** It is lost: nobody may board any more. */
static void begin_break(Object &vehicle) {
  vehicle.speed = 0;
  throw_out_crew(vehicle);
  vehicle.as_vehicle.set(NavigationFlag::breaks);
}

static void begin_voyage(Object &boat) {
  VehiclePart &part = boat.as_vehicle;
  part.clear(NavigationFlag::at_landing);
  part.clear(NavigationFlag::in_landing_cell);
  part.avoid_turn = 0;
  // At rest it lies along the shore, and it leaves backwards. A new one does not
  boat.heading = part.has(NavigationFlag::is_new) ? boat.angle : (boat.angle + 1024) & 2047;
  part.clear(NavigationFlag::is_new);
  raise_vehicle_to_ground(&boat.position);
  refresh_passenger_poses(&boat);
}

// 00463370
GAME_FUNCTION void init_vehicle_state(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  const VehicleType &type = type_of_vehicle(*vehicle);
  vehicle->set(RenderFlag::stays_level);
  vehicle->clear(Flag3::makes_splashes);
  part.clear(NavigationFlag::breaks);
  switch (vehicle->vehicle_state) {
    case VehicleState::boat_rests:
      vehicle->speed = 0;
      part.collision_timer = 0;
      part.clear(NavigationFlag::at_landing);
      part.clear(NavigationFlag::in_landing_cell);
      part.set(NavigationFlag::checks_boarding);
      raise_vehicle_to_ground(&vehicle->position);
      refresh_passenger_poses(vehicle);
      stop(*vehicle);
      break;
    case VehicleState::balloon_rests:
      vehicle->speed = 0;
      part.collision_timer = 0;
      vehicle->position.height = type.height + calc_point_height(vehicle->position.x, vehicle->position.y);
      refresh_passenger_poses(vehicle);
      stop(*vehicle);
      break;
    case VehicleState::boat_moves: begin_voyage(*vehicle); break;
    case VehicleState::balloon_moves:
      vehicle->heading = vehicle->angle;
      // As refresh_passenger_poses, but by live_object, as in the original: a mod can hook it
      if (part.passenger_count == 0) break;
      for (i32 seat = 0; seat < type.seats; seat++)
        if (Object *const passenger = live_object(part.seats[seat])) refresh_person_animation(passenger);
      break;
    case VehicleState::sinks:
      vehicle->clear(RenderFlag::stays_level);
      vehicle->set(Flag3::makes_splashes);
      begin_break(*vehicle);
      break;
    case VehicleState::rises_away: begin_break(*vehicle); break;
    case VehicleState::stranded: break;
    case VehicleState::grounded: init_grounded_boat(vehicle); break;
    case VehicleState::tumbles:
      begin_break(*vehicle);
      part.set(NavigationFlag::never_ages);
      part.hold_timer = type.flies() ? 2 : 10;
      break;
  }
  if (!vehicle->has(Flag4::makes_sound)) return;
  if (is_boat(*vehicle) && vehicle->vehicle_state != VehicleState::boat_moves) stop_object_sound(boat_sound, vehicle);
  if (is_balloon(*vehicle) && vehicle->vehicle_state != VehicleState::balloon_moves)
    stop_object_sound(balloon_sound, vehicle);
}

// 00464710
GAME_FUNCTION void init_grounded_boat(Object *boat) {
  begin_break(*boat);
  boat->as_vehicle.life = next_random(game_state.random) % 128 + 160;
  if (boat->as_vehicle.roll == 0) boat->as_vehicle.roll = next_random(game_state.random) % 2 ? 1 : -1;
  boat->as_vehicle.roll &= 2047;
}

/** Follow the ground, or what a push has done. */
static void settle(Object &vehicle) {
  VehiclePart &part = vehicle.as_vehicle;
  if (vehicle.has(Flag2::ground_changed)) part.set(NavigationFlag::has_moved);
  if (part.has(NavigationFlag::has_moved)) {
    part.clear(NavigationFlag::has_moved);
    if (type_of_vehicle(vehicle).flies()) adjust_balloon_height(&vehicle);
    else step_boat_physics(&vehicle);
    part.set(NavigationFlag::moves_passengers);
  }
  if (part.hold_timer != 0) part.hold_timer--;
}

/** Pieces fly, and a blast throws back who stands near. */
static void burst(Object &vehicle) {
  collapse_building_faces(&vehicle, 0, 0, 255, nullptr, vehicle.as_vehicle.has(NavigationFlag::broke_on_land), -1, -1,
                          0);
  Object *const blast = create_object(Kind::effect, u8(EffectModel::blast_wave), u8(vehicle.tribe), &vehicle.position);
  if (blast) set_blast_parameters(blast, 3, 2, 5, 98, 140, 1, 0);
  delete_object(&vehicle);
  play_sound(blast, type_of_vehicle(vehicle).flies() ? balloon_breaks_sound : boat_breaks_sound, 0);
}

static void step_sinking(Object &boat) {
  const MapPoint place = boat.position.point();
  if (terrain_supports_person(&place)) return burst(boat);
  if (boat.as_vehicle.pitch < 398) boat.as_vehicle.pitch += 8;
  boat.position.height -= 8;
  if (boat.position.height < -191) delete_object(&boat);
}

static void step_rising(Object &balloon) {
  balloon.position.height += 80;
  if (balloon.position.height >= highest_ground) burst(balloon);
}

/** A balloon goes up and down with everybody in it, 28 units in 32 turns. */
static void bob(Object &balloon) {
  const i32 phase = balloon.counter % 16;
  const i32 speed = smaller(phase, 16 - phase) / 2;
  const i32 climb = balloon.counter & 16 ? -speed : speed;
  balloon.position.height += climb;
  for (i32 seat = 0; seat < type_of_vehicle(balloon).seats; seat++)
    if (Object *const passenger = live_object(balloon.as_vehicle.seats[seat])) passenger->position.height += climb;
}

// 00463780
GAME_FUNCTION void step_vehicle(Object *vehicle) {
  const u16 angle = vehicle->angle;
  const i16 height = vehicle->position.height;
  if (vehicle->as_vehicle.reserved_time != 0) vehicle->as_vehicle.reserved_time--;
  step_vehicle_push(vehicle);
  switch (vehicle->vehicle_state) {
    case VehicleState::boat_rests:
    case VehicleState::balloon_rests:
      settle(*vehicle);
      step_resting_vehicle(vehicle);
      settle_resting_vehicle(vehicle);
      break;
    case VehicleState::boat_moves: step_moving_boat(vehicle); break;
    case VehicleState::balloon_moves: step_moving_balloon(vehicle); break;
    case VehicleState::sinks: step_sinking(*vehicle); break;
    case VehicleState::rises_away: step_rising(*vehicle); break;
    case VehicleState::stranded: step_stranded_vehicle(vehicle); break;
    case VehicleState::grounded: step_grounded_boat(vehicle); break;
    case VehicleState::tumbles: step_tumbling_vehicle(vehicle); break;
  }
  dip_vehicle(vehicle);
  age_vehicle(vehicle);
  if (!vehicle->as_vehicle.has(NavigationFlag::breaks) && type_of_vehicle(*vehicle).flies()) bob(*vehicle);
  vehicle->clear(Flag2::ground_changed);
  vehicle->clear(Flag2::is_pushed);
  if (vehicle->has(Flag3::measures_whole_turn)) return;
  const i16 turned = vehicle->angle - angle;
  vehicle->angle_change = turned > 1024 ? turned - 2048 : turned < -1024 ? turned + 2048 : turned;
  vehicle->velocity_height = vehicle->position.height - height;
}

// 00463e80
GAME_FUNCTION void step_resting_vehicle(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  const Object *const driver = choose_vehicle_driver(vehicle);
  if (driver && driver->speed != 0 && driver->as_person.animation_turns == 0) {
    if (part.hold_timer != 0) part.hold_timer--;
    else if (passenger_coming(vehicle)) part.hold_timer = 20;
    else enter_state(*vehicle, type_of_vehicle(*vehicle).moving_state);
  }
  if (part.has(NavigationFlag::moves_passengers)) {
    part.clear(NavigationFlag::moves_passengers);
    move_passengers(vehicle);
  }
}

// 00466d90
GAME_FUNCTION void settle_resting_vehicle(Object *vehicle) {
  if (vehicle->counter % 32 != 0) return;
  if (vehicle->speed != 0) {
    vehicle->speed = 0;
    return;
  }
  bool has_moved = slide_to_landing(vehicle, slide_step);
  const u16 wanted = heading_along_shore(vehicle->position.point(), vehicle->angle);
  if (vehicle->angle != wanted) {
    has_moved = true;
    const i16 difference = angle_distance(wanted, vehicle->angle);
    const i16 side = turn_direction(wanted, vehicle->angle);
    vehicle->angle = difference < 12 ? wanted : (vehicle->angle + side * 11) & 2047;
  }
  if (has_moved) move_passengers(vehicle);
}

/** In the middle of a cell where it can stay. */
static bool can_stop_here(const Object &vehicle) {
  const MapPoint place = vehicle.position.point();
  if (place.x % cell_size != cell_size / 2 || place.y % cell_size != cell_size / 2) return false;
  if (!type_of_vehicle(vehicle).flies()) return vehicle_can_float(&vehicle, &place);
  const PackedCell number = PackedCell(anchor_to_cell(&place));
  const Cell &cell = cell_at(number);
  return is_open(cell) && vehicle_cell_free(number, &vehicle) && balloon_can_stay(cell, &vehicle);
}

/** The driver has stopped, and the vehicle hardly moves any more. */
static void come_to_rest(Object &vehicle, u16 sound) {
  stop(vehicle);
  if (can_stop_here(vehicle)) {
    vehicle.speed = 0;
    stop_object_sound(sound, &vehicle);
    enter_state(vehicle, type_of_vehicle(vehicle).rest_state);
  } else {
    slide_to_landing(&vehicle, slide_step);
  }
}

// 00463f20
GAME_FUNCTION void step_moving_boat(Object *boat) {
  VehiclePart &part = boat->as_vehicle;
  settle(*boat);
  const bool has_met_something = part.collision_timer != 0 && --part.collision_timer == 0;
  Object *const driver = choose_vehicle_driver(boat);
  if (driver && has_met_something) driver->set(Flag2::needs_route);
  const i32 wanted = driver ? driver->speed : 0;
  if (wanted == 0 && boat->speed < 2) {
    come_to_rest(*boat, boat_sound);
  } else {
    if (wanted == 0) refresh_passenger_poses(boat);
    update_vehicle_speed(boat, driver, wanted);
    step_boat_physics(boat);
    if (!boat->has(Flag4::makes_sound)) play_sound(boat, boat_sound, while_it_moves);
  }
  move_passengers(boat);
}

// 004641d0
GAME_FUNCTION void step_moving_balloon(Object *balloon) {
  if (balloon->as_vehicle.collision_timer != 0) balloon->as_vehicle.collision_timer--;
  settle(*balloon);
  Object *const driver = choose_vehicle_driver(balloon);
  const i32 wanted = driver ? driver->speed : 0;
  if (wanted == 0 && balloon->speed < 2) {
    come_to_rest(*balloon, balloon_sound);
  } else {
    if (wanted == 0) refresh_passenger_poses(balloon);
    update_vehicle_speed(balloon, driver, wanted);
    step_balloon_physics(balloon);
    if (wanted != 0) arrive_with_vehicle(balloon, driver);
    if (!balloon->has(Flag4::makes_sound)) play_sound(balloon, balloon_sound, while_it_moves);
  }
  move_passengers(balloon);
}

/** Choose a place to drift to, or 4096 units in any direction when there is none near. */
static void begin_drift(Object &vehicle) {
  const MapPoint from = vehicle.position.point();
  const bool is_found = type_of_vehicle(vehicle).flies()
                            ? find_balloon_landing(&vehicle, &from, &vehicle.goal)
                            : find_vehicle_landing(&vehicle, &from, &vehicle.goal, nullptr);
  if (is_found) {
    vehicle.as_vehicle.hold_timer = 128;
  } else {
    vehicle.as_vehicle.hold_timer = 64;
    Position place = vehicle.position;
    move_by_angle(&place, next_random(game_state.random) & 2047, 4096);
    vehicle.goal = place.point();
  }
  vehicle.as_vehicle.clear(NavigationFlag::checks_boarding);
  vehicle.substate = 1;
  vehicle.set(Flag2::step_begins);
}

static bool is_at_goal(const Object &vehicle) {
  return distance(i16(vehicle.goal.x), i16(vehicle.position.x)) < 80 &&
         distance(i16(vehicle.goal.y), i16(vehicle.position.y)) < 80;
}

/** Whether it has arrived at a place where people can board. */
static bool drift(Object &vehicle) {
  if (vehicle.has(Flag2::step_begins)) {
    vehicle.speed = 8;
    vehicle.clear(Flag2::step_begins);
  }
  if (--vehicle.as_vehicle.hold_timer < 1) {  // the second time in this turn
    vehicle.substate = 0;
    vehicle.set(Flag2::step_begins);
    return false;
  }
  vehicle.heading = direction_to(vehicle.position.point(), vehicle.goal);
  coast_vehicle(&vehicle);
  return vehicle_boardable(&vehicle) && is_at_goal(vehicle);
}

// 00464480
GAME_FUNCTION void step_stranded_vehicle(Object *vehicle) {
  settle(*vehicle);
  const bool has_crew = vehicle->as_vehicle.passenger_count != 0;
  if (!has_crew && vehicle->substate == 0) return begin_drift(*vehicle);
  if (has_crew || (vehicle->substate == 1 && drift(*vehicle)))
    enter_state(*vehicle, type_of_vehicle(*vehicle).rest_state);
}

// 004648a0
GAME_FUNCTION void step_grounded_boat(Object *boat) {
  boat->clear(RenderFlag::stays_level);
  if (boat->has(Flag2::ground_changed))
    boat->position.height = larger(boat->position.height, calc_point_height(boat->position.x, boat->position.y));
  if (!terrain_of(cell_at(boat->position.point().half_cell())).is(Terrain::land))
    return enter_state(*boat, type_of_vehicle(*boat).rest_state);
  // It tips over until it lies on its side
  u16 &roll = boat->as_vehicle.roll;
  if (roll > 0 && roll < 512) roll += 8;
  else if (roll > 1536 && roll < 2048) roll -= 8;
  roll &= 2047;
}

// 004649b0
GAME_FUNCTION void step_tumbling_vehicle(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  vehicle->clear(RenderFlag::stays_level);
  if (!type_of_vehicle(*vehicle).flies()) {
    part.roll = (part.roll + 204) & 2047;
    part.pitch = (part.pitch + 153) & 2047;
    if (vehicle->position.height <= calc_point_height(vehicle->position.x, vehicle->position.y)) part.hold_timer = 0;
  }
  if (--part.hold_timer < 1) burst(*vehicle);
}

/** Hit, or on ground that has changed. */
static bool was_disturbed(const Object &vehicle) {
  return vehicle.has(Flag2::ground_changed) || vehicle.has(Flag2::is_pushed);
}

static bool is_given_up(const Object &vehicle) {
  return vehicle.vehicle_state == VehicleState::stranded || vehicle.vehicle_state == VehicleState::grounded;
}

// 00463cb0
GAME_FUNCTION void age_vehicle(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  const VehicleType &type = type_of_vehicle(*vehicle);
  if (part.life == 0) return;
  if (--part.life < 1) {
    if (vehicle->vehicle_state == VehicleState::grounded) part.set(NavigationFlag::broke_on_land);
    return enter_state(*vehicle, type.flies() ? VehicleState::rises_away : VehicleState::sinks);
  }
  if (vehicle->speed != 0 || part.passenger_count != 0) part.life = type.life;
  if (part.has(NavigationFlag::never_ages)) return;

  if (vehicle->counter % 64 == 0 || was_disturbed(*vehicle)) part.set(NavigationFlag::checks_boarding);
  if (part.has(NavigationFlag::checks_boarding) && !is_given_up(*vehicle) && part.passenger_count == 0 &&
      !vehicle_boardable(vehicle))
    enter_state(*vehicle, VehicleState::stranded);
  if ((vehicle->counter % 16 == 0 || was_disturbed(*vehicle)) && !type.flies() &&
      vehicle->vehicle_state != VehicleState::grounded &&
      terrain_of(cell_at(vehicle->position.point().half_cell())).is(Terrain::land))
    enter_state(*vehicle, VehicleState::grounded);
}

// 00466be0
GAME_FUNCTION void dip_vehicle(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  if (part.dip_step == 0) return;
  part.set(NavigationFlag::has_moved);
  part.dip_step++;
  if (part.dip_step == 4 && !type_of_vehicle(*vehicle).flies() && vehicle->position.height < 1)
    create_object(Kind::effect, u8(EffectModel::splash), u8(TribeId::nobody), &vehicle->position);
  switch (part.dip_step) {
    case 2: vehicle->position.height -= 16; break;
    case 3: vehicle->position.height -= 8; break;
    case 4: vehicle->position.height -= 4; break;
    case 5: part.dip_step = 0; break;
  }
}

static i16 slowed(i32 speed) { return speed * 22 / 32; }

/** A balloon that must turn flies at a quarter of its speed. */
static bool must_turn(const Object &vehicle, const Object &driver) {
  return angle_distance(direction_to(vehicle.position.point(), driver.waypoint), vehicle.angle) > 55;
}

// 00466a20
GAME_FUNCTION void update_vehicle_speed(Object *vehicle, const Object *driver, i32 wanted) {
  const MovementType &movement = movement_of(*vehicle);
  i16 &speed = vehicle->speed;
  if (vehicle->as_vehicle.collision_timer != 0) {
    speed = larger(i16(speed * 24 / 32), movement.second_speed / 2);
    return;
  }
  if (wanted == 0) {
    if (speed <= 1) return;
    speed = slowed(speed);
    if (speed < 6) speed = 1;
    return;
  }
  i32 top = movement.speed;
  if (type_of_vehicle(*vehicle).flies() && driver && must_turn(*vehicle, *driver)) top /= 4;
  if (speed == top) return;
  if (speed < 10) speed = 10;
  else if (speed < top) speed = smaller(i16(speed * 56 / 32), top);
  else speed = larger(slowed(speed), top);
}

// 00466f00
GAME_FUNCTION void damage_vehicle(Object *vehicle, i8 attacker, i16 damage) {
  if (!has(LevelFlag2::no_damage) && i8(vehicle->tribe) != attacker) vehicle->as_vehicle.life -= damage;
}
