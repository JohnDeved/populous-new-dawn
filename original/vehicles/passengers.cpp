// Who sits in a boat or balloon: how people get in and out, and who drives.
#include "ai/ai.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/paths.h"
#include "people/people.h"
#include "vehicles/vehicles.h"

// Rows of `person_animation_rows` for the jump into or out of a vehicle
constexpr int jump_with_wood = 4;
constexpr int jump_with_free_hands = 7;

constexpr int seats_per_layout = 12;

/** The original takes the count as a number with a sign, here and where somebody jumps out. */
static bool has_free_seat(const Object &vehicle) {
  return i8(vehicle.as_vehicle.passenger_count) < type_of_vehicle(vehicle).seats;
}

static bool can_board(const Object &vehicle, const Object &person) {
  if (vehicle.as_vehicle.has(NavigationFlag::breaks) || !has_free_seat(vehicle) || !vehicle_boardable(&vehicle))
    return false;
  return vehicle.as_vehicle.passenger_count == 0 || find(vehicle.as_vehicle.seats[0])->tribe == person.tribe;
}

// 004666f0
GAME_FUNCTION u8 vehicle_can_board(const Object *vehicle, const Object *person) { return can_board(*vehicle, *person); }

/** A computer player also keeps away from vehicles that one of his tasks has reserved. */
static bool is_free_for(const Object &person, const Object &vehicle) {
  return can_board(vehicle, person) &&
         (tribe_of(person.tribe).player_type != PlayerType::computer || vehicle_task(&vehicle) == 0);
}

static Object *first_vehicle_in(const Cell &cell, bool flies) {
  Object *object = first_in(cell);
  while (object && !(object->kind == Kind::vehicle && type_of_vehicle(*object).flies() == flies))
    object = next_in_cell(*object);
  return object;
}

// 004666a0
GAME_FUNCTION Object *vehicle_in_cell(const Cell *cell) {
  if (boat_count == 0 && balloon_count == 0) return nullptr;
  Object *object = first_in(*cell);
  while (object && object->kind != Kind::vehicle) object = next_in_cell(*object);
  return object;
}

// 004665c0
GAME_FUNCTION Object *boat_in_cell(const Cell *cell) {
  return boat_count == 0 ? nullptr : first_vehicle_in(*cell, false);
}

// 00466630
GAME_FUNCTION Object *balloon_in_cell(const Cell *cell) {
  return balloon_count == 0 ? nullptr : first_vehicle_in(*cell, true);
}

// 004663c0
GAME_FUNCTION Object *boarding_boat(const Object *person, const Cell *cell) {
  Object *const boat = boat_count == 0 ? nullptr : first_vehicle_in(*cell, false);
  return boat && is_free_for(*person, *boat) ? boat : nullptr;
}

// 004664c0
GAME_FUNCTION Object *boarding_balloon(const Object *person, const Cell *cell) {
  Object *const balloon = balloon_count == 0 ? nullptr : first_vehicle_in(*cell, true);
  return balloon && is_free_for(*person, *balloon) ? balloon : nullptr;
}

// 00466920
GAME_FUNCTION Object *nearest_free_balloon(const Object *person, const Position *from, i32 nearest, i32 farthest) {
  Object *found = nullptr;
  i32 limit = farthest * farthest;
  for (Object *balloon = balloons; balloon; balloon = balloon->next_in_list) {
    const i32 distance = calc_squared_distance_toroidal(from, &balloon->position);
    if (distance < nearest * nearest || distance >= limit || !is_free_for(*person, *balloon)) continue;
    limit = distance;
    found = balloon;
  }
  return found;
}

/** The pictures of a jump. They run once, with a different one for people who carry wood. */
static void begin_jump(Object &person) {
  const bool carries = person.as_person.cargo != 0;
  const int row = carries ? jump_with_wood : jump_with_free_hands;
  const u8 animation = person_animation_rows[row * person_models + person.model];
  set_person_animation(&person, animation);
  if (!carries) {
    person.frame = 0;
    person.frame_time = draw_types[person.draw_type].frame_count;
  }
  person.as_person.set(Assignment::shows_jump);
  person.as_person.animation_turns =
      animation_directions[i16(person_animations[animation * 2])].frame_count * (draw_types[person.draw_type].step + 1);
}

static bool is_near(MapPoint a, MapPoint b) {
  return distance(i16(a.x), i16(b.x)) < 440 && distance(i16(a.y), i16(b.y)) < 440;
}

// 004657d0
GAME_FUNCTION u8 board_vehicle(Object *person, Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  const VehicleType &type = type_of_vehicle(*vehicle);
  i32 seat = 0;
  while (seat < type.seats && part.seats[seat] != ObjectId::none) seat++;
  if (seat >= type.seats) return false;

  part.clear(NavigationFlag::parked);
  begin_jump(*person);
  person->set(Flag4::above_ground);
  person->as_person.vehicle = vehicle->id;
  person_vehicle_event(person, false);
  if (type.flies()) person->set(Flag4::boarding);
  else person->clear(Flag4::boarding);

  part.seats[seat] = person->id;
  part.set(NavigationFlag::moves_passengers);
  part.hold_timer = 7;
  part.passenger_count++;
  part.crew_tribe = person->tribe;
  vehicle->tribe = person->person_model == PersonModel::spy ? TribeId(copied_tribe(person)) : person->tribe;
  person->clear(Flag4::route_failed);
  if (seat == 0) return true;

  // Who wants to go to the same place as the driver takes his route
  const Object *const driver = fill_driver_seat(vehicle);
  if (driver != person && person->route != 0 && driver->route != person->route && is_near(driver->goal, person->goal)) {
    release_route(person);
    attach_route(person, driver->route);
    person->route_step = driver->route_step;
  }
  return true;
}

/** The seat of a person, or the first one that is taken. */
static i32 find_seat(const Object &vehicle, const Object *person) {
  const ObjectId *const seats = vehicle.as_vehicle.seats;
  i32 seat = 0;
  while (seat < type_of_vehicle(vehicle).seats && (person ? seats[seat] != person->id : seats[seat] == ObjectId::none))
    seat++;
  return seat;
}

// 004659d0
GAME_FUNCTION Object *launch_vehicle_person(Object *vehicle, Object *person, const MapPoint *to) {
  VehiclePart &part = vehicle->as_vehicle;
  if (i8(part.passenger_count) <= 0) return nullptr;
  const i32 seat = find_seat(*vehicle, person);
  if (seat >= type_of_vehicle(*vehicle).seats) return nullptr;

  Object *const jumper = find(part.seats[seat]);
  jumper->as_person.vehicle = ObjectId::none;
  jumper->clear(Flag4::boarding);
  jumper->set(Flag4::above_ground);
  jumper->set(Flag4::wades_from_boat);
  draw_walk_speed(jumper);
  const u16 angle = angle_toward(jumper->position.point(), *to);
  clear_push_velocity(jumper);
  add_velocity(&jumper->push_x, 160, angle);
  jumper->push_height += 60;
  person_vehicle_event(jumper, true);
  begin_jump(*jumper);

  part.passenger_count--;
  part.seats[seat] = ObjectId::none;
  part.set(NavigationFlag::moves_passengers);
  part.dip_step = 2;
  part.crew_tribe = jumper->tribe;
  if (part.passenger_count != 0 && seat == 0) fill_driver_seat(vehicle);
  return jumper;
}

// 00466c80
GAME_FUNCTION u8 leave_vehicle(Object *person, i8 anywhere) {
  Object *const vehicle = find_living(person->as_person.vehicle);
  if (!vehicle) return false;
  MapPoint exit;
  if (!find_vehicle_exit(vehicle, &exit) && !anywhere) return false;
  launch_vehicle_person(vehicle, person, &exit);
  return true;
}

// 004668b0
GAME_FUNCTION Object *fill_driver_seat(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  if (part.passenger_count == 0) return nullptr;
  if (part.seats[0] == ObjectId::none) {
    for (i32 seat = 1; seat < type_of_vehicle(*vehicle).seats; seat++) {
      if (part.seats[seat] == ObjectId::none) continue;
      part.seats[0] = part.seats[seat];
      part.seats[seat] = ObjectId::none;
      break;
    }
  }
  return find(part.seats[0]);
}

/** He has an order that is not to board this vehicle, or she is a Shaman on her way to cast. */
static bool wants_to_go(const Object &person) {
  const PersonPart &part = person.as_person;
  const bool is_boarding = part.order_state == u8(OrderCommand::board_vehicle) && part.vehicle == part.target;
  if (part.orders[part.order_cursor] != 0 && !is_boarding) return true;
  return person.person_model == PersonModel::shaman && person.person_state == PersonState::walks_to_cast;
}

/** Free the seats of the dead. While somebody jumps the seats must be set anew. */
static void check_seats(Object &vehicle) {
  VehiclePart &part = vehicle.as_vehicle;
  for (i32 seat = 0; seat < type_of_vehicle(vehicle).seats; seat++) {
    if (part.seats[seat] == ObjectId::none) continue;
    const Object *const passenger = find_living(part.seats[seat]);
    if (!passenger) {
      part.seats[seat] = ObjectId::none;
      part.passenger_count--;
    } else if (passenger->as_person.animation_turns != 0) {
      part.set(NavigationFlag::moves_passengers);
    }
  }
}

// 00466760
GAME_FUNCTION Object *choose_vehicle_driver(Object *vehicle) {
  VehiclePart &part = vehicle->as_vehicle;
  if (part.passenger_count == 0) return nullptr;
  check_seats(*vehicle);
  Object *driver = fill_driver_seat(vehicle);
  if (!driver) return nullptr;
  for (i32 seat = 0; seat < type_of_vehicle(*vehicle).seats; seat++) {
    const Object *const passenger = find_living(part.seats[seat]);
    if (!passenger || !wants_to_go(*passenger)) continue;
    if (seat == 0) break;
    const ObjectId previous = part.seats[0];
    part.seats[0] = part.seats[seat];
    part.seats[seat] = previous;
    driver = find(part.seats[0]);
    if (driver->route == 0) driver->set(Flag2::needs_route);
    break;
  }
  return driver;
}

/** How much higher than the way to his seat a person is, by the turns that are left of his jump. */
static i32 height_of_jump(i32 turns_left) {
  switch (turns_left) {
    case 1: return 40;
    case 2:
    case 3: return 100;
    case 4: return 20;
    default: return 0;
  }
}

static void face(Object &person, u16 angle) {
  if (person.has(Flag2::turns_to_angle)) person.turn_to.x = angle;
  person.heading = angle;
  person.angle = person.has(Flag2::walks_backwards) ? (angle + 1024) & 2047 : angle;
}

/** One turn of the jump toward a seat: a part of the way that is left, and of the turn to the front. */
static void jump_to_seat(Object &vehicle, Object &person, Position &place) {
  const i32 turns_left = u8(person.as_person.animation_turns);
  const MapPoint from = person.position.point(), seat = place.point();
  vehicle.as_vehicle.set(NavigationFlag::moves_passengers);
  const u16 direction = angle_toward(from, seat);
  const i32 distance = calc_distance_toroidal(&from, &seat);
  const i32 seat_height = place.height;
  place = person.position;
  move_by_angle(&place, direction, distance / turns_left);
  // Added to the height of the seat, not to his own. So who stands lower is at once above the seat, and comes down to it
  place.height = seat_height + (seat_height - place.height) / turns_left + height_of_jump(turns_left);

  const u16 front = vehicle.angle;
  const i16 difference = angle_distance(front, person.heading);
  const i16 side = turn_direction(front, person.heading);
  face(person, (person.heading + difference / turns_left * side) & 2047);
  if (turns_left == 3) person.clear(Flag4::above_ground);
  if (turns_left == 1) vehicle.as_vehicle.dip_step = 1;
}

// 00465ea0
GAME_FUNCTION void move_passengers(Object *vehicle) {
  const VehicleType &type = type_of_vehicle(*vehicle);
  const u16 front = vehicle->angle, right = (front + 512) & 2047;
  for (i32 seat = 0; seat < type.seats; seat++) {
    Object *const person = find_living(vehicle->as_vehicle.seats[seat]);
    if (!person) continue;
    const i16 *const offset = &vehicle_seats[(type.seat_layout * seats_per_layout + seat) * 3];
    Position place = vehicle->position;
    move_by_angle(&place, front, offset[1]);
    move_by_angle(&place, right, offset[0]);
    place.height += offset[2];
    if (person->as_person.animation_turns != 0) jump_to_seat(*vehicle, *person, place);
    else if (!person->as_person.has(Assignment::keeps_pose)) face(*person, front);
    move_object(person, &place);
    person->set(Flag2::frozen);
  }
}

// 00466e90
GAME_FUNCTION void refresh_passenger_poses(Object *vehicle) {
  if (vehicle->as_vehicle.passenger_count == 0) return;
  for (i32 seat = 0; seat < type_of_vehicle(*vehicle).seats; seat++)
    if (Object *const passenger = find_living(vehicle->as_vehicle.seats[seat])) refresh_person_animation(passenger);
}

static bool leads_through(const Route &route, i32 step, HalfCell cell) {
  for (; step < route.point_count; step++)
    if (route.points[step].place().is_in_cell_of(cell)) return true;
  return false;
}

/** Whether the route of an object leads into this vehicle. */
static bool is_coming(const Object &object, const Object &vehicle) {
  if (object.route == 0) return false;
  const Route &route = game_state.routes[object.route];
  if (type_of_vehicle(vehicle).flies()) return route.has(RouteFlag::ends_at_balloon);
  return route.has(RouteFlag::has_vehicle_leg) &&
         leads_through(route, object.route_step, vehicle.position.point().half_cell());
}

static bool is_somebody_coming(const Cell &cell, const Object &vehicle, const Object *driver) {
  if (terrain_of(cell).is(Terrain::water)) return false;
  for (const Object *object = first_in(cell); object; object = next_in_cell(*object))
    if ((!driver || is_friend(driver->tribe, object->tribe)) && is_coming(*object, vehicle)) return true;
  return false;
}

// 00465c50
GAME_FUNCTION u8 passenger_coming(const Object *vehicle) {
  if (!has_free_seat(*vehicle)) return false;
  const Object *const driver = vehicle->as_vehicle.passenger_count == 0 ? nullptr : find(vehicle->as_vehicle.seats[0]);
  const u8 search = start_cell_search(SearchType::rings, 0, 0, 6);
  if (search == 0) return false;
  const HalfCell middle = vehicle->position.point().half_cell();
  bool comes = false;
  i32 x, y;
  while (!comes && next_search_cell(search, &x, &y))
    comes = is_somebody_coming(cell_at(middle.moved(2 * x, 2 * y)), *vehicle, driver);
  end_cell_search(search);
  return comes;
}
