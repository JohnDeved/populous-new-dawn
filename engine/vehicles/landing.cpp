// Where a boat or balloon can stop, and where people get in and out.
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "paths/paths.h"
#include "people/people.h"
#include "vehicles/vehicles.h"

constexpr int search_rings = 16;

static bool has_other_vehicle(const Cell &cell, const Object *vehicle) {
  for (const Object *object = first_in(cell); object; object = next_in_cell(*object))
    if (object->kind == Kind::vehicle && object != vehicle) return true;
  return false;
}

/** A beach where a boat can land. */
static bool is_landing_beach(const Cell &cell) {
  return cell.has(CellFlag::flat_beach) && terrain_of(cell).is(Terrain::coast) &&
         !terrain_of(cell).is(Terrain::no_landing);
}

static bool boat_can_float(const Cell &cell, const Object *boat) {
  if (!is_open(cell) || has_other_vehicle(cell, boat)) return false;
  if (terrain_of(cell).is(Terrain::coast)) return is_landing_beach(cell);
  return terrain_of(cell).is(Terrain::water);
}

static bool balloon_can_stop(const Cell &cell, const Object *balloon) {
  return is_open(cell) && !has_other_vehicle(cell, balloon) && balloon_can_stay(cell, balloon);
}

// 00465510
HOOKABLE u8 vehicle_cell_free(PackedCell cell, const Object *vehicle) {
  return !has_other_vehicle(cell_at(cell), vehicle);
}

// 004650d0
HOOKABLE u8 vehicle_can_float(const Object *vehicle, const MapPoint *point) {
  return boat_can_float(cell_at(point->half_cell()), vehicle);
}

// 00465440
HOOKABLE u8 balloon_can_rest(const Object *balloon, const MapPoint *point) {
  return balloon_can_stop(cell_at(point->half_cell()), balloon);
}

// 00464f90
HOOKABLE u8 vehicle_can_land(const Object *vehicle, const MapPoint *point) {
  const Cell &cell = cell_at(point->half_cell());
  if (!is_open(cell)) return false;
  if (type_of_vehicle(*vehicle).flies()) return !has_other_vehicle(cell, vehicle) && !cell.has(CellFlag::scenery);
  return cell.has(CellFlag::flat_beach) && !has_other_vehicle(cell, vehicle) && is_landing_beach(cell);
}

// 00465650
HOOKABLE u8 vehicle_boardable(const Object *vehicle) {
  if (vehicle->as_vehicle.has(NavigationFlag::breaks)) return false;
  const Cell &cell = cell_of(*vehicle);
  if (cell.has(CellFlag::closed) || cell.has(CellFlag::unknown_100000)) return false;
  const bool is_near_ground = type_of_vehicle(*vehicle).flies() ? is_ground(cell) && !cell.has(CellFlag::building)
                                                                : terrain_of(cell).is(Terrain::coast);
  return is_near_ground && vehicle->speed < movement_of(*vehicle).speed;
}

// 00465750
HOOKABLE u8 balloon_can_board(const Object *balloon) {
  const Cell &cell = cell_of(*balloon);
  return !balloon->as_vehicle.has(NavigationFlag::breaks) && is_ground(cell) && is_open(cell) &&
         !cell.has(CellFlag::scenery);
}

static bool can_stop(const Object *vehicle, bool flies, HalfCell place) {
  const Cell &cell = cell_at(place);
  return flies ? balloon_can_stop(cell, vehicle) : boat_can_float(cell, vehicle);
}

/** Move a point to the nearest other cell where a vehicle can stop. */
static bool find_other_cell(const Object *vehicle, bool flies, MapPoint &point) {
  const HalfCell middle = point.half_cell().corner();
  const u8 search = start_cell_search(SearchType::rings, 0, 0, search_rings);
  if (search == 0) return false;
  bool is_found = false;
  i32 x, y;
  while (!is_found && next_search_cell(search, &x, &y)) {
    const HalfCell place = middle.moved(2 * x, 2 * y);
    is_found = can_stop(vehicle, flies, place);
    if (is_found) point = centre_of_cell(place);
  }
  end_cell_search(search);
  return is_found;
}

// 00464ce0
HOOKABLE u8 find_boat_landing(const Object *boat, const MapPoint *near, MapPoint *found) {
  MapPoint point = *near;
  const bool is_found = can_stop(boat, false, point.half_cell()) || find_other_cell(boat, false, point);
  *found = point;
  return is_found;
}

// 004651b0
HOOKABLE u8 find_balloon_landing(const Object *balloon, const MapPoint *near, MapPoint *found) {
  MapPoint point = *near;
  // Unlike a boat it finds nothing if it can stay. So a stranded one that could stay flies off to a place at random
  const bool is_found = !can_stop(balloon, true, point.half_cell()) && find_other_cell(balloon, true, point);
  *found = point;
  return is_found;
}

/** Whether the person finds a way to the water beside a landing place. */
static bool can_reach(Object &person, const Object &vehicle, MapPoint place) {
  move_point_to_water(&place, 162);
  move_point_to_water(&place, cell_size);
  const HalfCell from = vehicle.position.point().half_cell(), to = place.half_cell();
  const RoutePoint start{from.x, from.y, 0, 0}, goal{to.x, to.y, 0, 0};
  const u16 route = build_corrected_route(&person, &start, &goal, 0);
  person.clear(Flag2::needs_route);
  return route != 0;
}

/** Look for the nearest other cell where a vehicle can land. */
static bool find_land(const Object &vehicle, bool flies, MapPoint &place, Object *person) {
  const u8 search = start_cell_search(SearchType::rings, 0, 0, search_rings);
  if (search == 0) return false;
  const HalfCell middle = place.half_cell().corner();
  const bool needs_way = person && !flies;
  bool is_found = false;
  int tries = 4;
  i32 x, y;
  while (!is_found && tries > 0 && next_search_cell(search, &x, &y)) {
    const MapPoint candidate = centre_of_cell(middle.moved(2 * x, 2 * y));
    if (!vehicle_can_land(&vehicle, &candidate)) continue;
    is_found = !needs_way || can_reach(*person, vehicle, candidate);
    if (is_found) place = candidate;
    tries--;
  }
  end_cell_search(search);
  return is_found;
}

// 00464ae0
HOOKABLE i8 find_vehicle_landing(Object *vehicle, const MapPoint *goal, MapPoint *waypoint, Object *person) {
  MapPoint place = *goal;
  const bool flies = type_of_vehicle(*vehicle).flies();
  const bool is_found = vehicle_can_land(vehicle, &place) || find_land(*vehicle, flies, place, person);
  if (is_found && !flies) move_point_to_water(&place, 162);
  *waypoint = place;
  return is_found;
}

/** Point inland of the middle of a coast cell, for each shore_direction. */
static MapPoint inland_of(MapPoint middle, i32 shore) {
  constexpr i8 inland[8][2] = {{0, -1}, {-1, -1}, {-1, 0}, {-1, 1}, {0, 1}, {1, 1}, {1, 0}, {1, -1}};
  return shore < 0 || shore > 7 ? middle : middle.moved(inland[shore][0] * 384, inland[shore][1] * 384);
}

// 00466190
HOOKABLE u8 find_vehicle_exit(const Object *vehicle, MapPoint *place) {
  const bool flies = type_of_vehicle(*vehicle).flies();
  const HalfCell own_place = vehicle->position.point().half_cell();
  const TerrainCategory &terrain = terrain_of(cell_at(own_place));
  Position to = vehicle->position;
  MapPoint exit;
  u16 angle = vehicle->angle;
  if (terrain.is(Terrain::coast)) {
    exit = inland_of(centre_of_cell(own_place), terrain.shore_direction);
    angle = ((terrain.shore_direction + 4) & 7) * 256;
  } else {
    move_by_angle(&to, angle, flies ? 1024 : 512);
    exit = to.point();
  }
  bool is_free = !standing_collision(&exit, true);
  for (int tries = 0; !is_free && tries < 7; tries++) {
    to = vehicle->position;
    angle = (angle + 256) & 2047;
    move_by_angle(&to, angle, flies ? 1024 : 768);
    exit = to.point();
    is_free = !standing_collision(&exit, true);
  }
  *place = is_free ? exit : vehicle->position.point();
  return is_free;
}

// 00466f30
HOOKABLE u8 vehicle_unload_ready(Object *vehicle, i8 at_once, i8 only_slow) {
  VehiclePart &part = vehicle->as_vehicle;
  if (at_once || vehicle->counter % 8 == 0) {
    MapPoint exit;
    if (vehicle_boardable(vehicle) && find_vehicle_exit(vehicle, &exit)) part.set(NavigationFlag::can_unload);
    else part.clear(NavigationFlag::can_unload);
    if (only_slow && vehicle->speed > 11) part.clear(NavigationFlag::can_unload);
  }
  return part.has(NavigationFlag::can_unload);
}

// 004655f0
HOOKABLE i32 shore_direction(const MapPoint *point) {
  return terrain_of(cell_at(point->half_cell())).shore_direction;
}

// 00465580
HOOKABLE u32 coast_heading(const MapPoint *point, u16 angle) { return heading_along_shore(*point, angle); }

// 00466fc0
HOOKABLE u8 slide_to_landing(Object *vehicle, i32 step) {
  const MapPoint &from = *vehicle->position.own_point();
  MapPoint landing;
  if (type_of_vehicle(*vehicle).flies()) find_balloon_landing(vehicle, &from, &landing);
  else find_boat_landing(vehicle, &from, &landing);
  landing = centre_of_cell(landing.half_cell());
  if (from.x == landing.x && from.y == landing.y) return false;

  vehicle->as_vehicle.set(NavigationFlag::has_moved);
  Position to = vehicle->position;
  if (distance(i16(landing.x), i16(from.x)) < step + 1 && distance(i16(landing.y), i16(from.y)) < step + 1) {
    to.x = landing.x;
    to.y = landing.y;
  } else {
    move_by_angle(&to, direction_to(from, landing), step);
  }
  // This does not count as velocity
  vehicle->clear(Flag3::measures_velocity);
  move_object(vehicle, &to);
  vehicle->set(Flag3::measures_velocity);
  return true;
}

// 00466cf0
HOOKABLE i32 balloon_height(const Object *balloon, const Position *place) {
  const i32 ground = calc_point_height(place->x, place->y);
  const Cell &cell = cell_at(place->point().half_cell());
  const bool is_free = !cell.has(CellFlag::building) && !cell.has(CellFlag::scenery);
  const VehicleType &type = type_of_vehicle(*balloon);
  return ground + (is_free ? type.height : type.height_over_buildings);
}

// 00463750
HOOKABLE void raise_vehicle_to_ground(Position *place) {
  place->height = larger(place->height, calc_point_height(place->x, place->y));
}
