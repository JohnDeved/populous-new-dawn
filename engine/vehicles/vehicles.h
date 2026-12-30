// Boats and balloons.
#pragma once
#include "records/state.h"

extern "C" {
  // One turn, vehicles.cpp

  void init_vehicle(Object *vehicle);
  /** Set a new vehicle down on a landing place, and give it its angle and life. */
  void place_new_vehicle(Object *vehicle);
  void init_vehicle_state(Object *vehicle);
  /** A boat on dry land throws its crew out and breaks after 160 to 287 turns. */
  void init_grounded_boat(Object *boat);
  void step_vehicle(Object *vehicle);
  void step_resting_vehicle(Object *vehicle);
  /** Now and then a vehicle at rest slides to the middle of its cell and turns along the shore. */
  void settle_resting_vehicle(Object *vehicle);
  void step_moving_boat(Object *boat);
  void step_moving_balloon(Object *balloon);
  /** Nobody can board it here, so it drifts to a place where that is possible. */
  void step_stranded_vehicle(Object *vehicle);
  void step_grounded_boat(Object *boat);
  void step_tumbling_vehicle(Object *vehicle);
  /** The life of an empty vehicle at rest runs out. This also finds out whether it is stranded or on dry land. */
  void age_vehicle(Object *vehicle);
  /** Dip into the water for a moment, after somebody came or left. */
  void dip_vehicle(Object *vehicle);
  /** `wanted` is the speed of the driver, 0 to stop. */
  void update_vehicle_speed(Object *vehicle, const Object *driver, i32 wanted);
  void damage_vehicle(Object *vehicle, i8 attacker, i16 damage);
  /** A vehicle that was pushed drifts, spins and falls until friction stops it. */
  void step_vehicle_push(Object *vehicle);

  // Who sits in it, passengers.cpp

  /** Take the first free seat. 0 when there is none. */
  u8 board_vehicle(Object *person, Object *vehicle);
  /** Let a person jump out toward a point, or the first one when `person` is none. Returns who has jumped. */
  Object *launch_vehicle_person(Object *vehicle, Object *person, const MapPoint *to);
  /** 0 when he stays because there is no room beside the vehicle. `anywhere`: he jumps all the same. */
  u8 leave_vehicle(Object *person, i8 anywhere);
  /** When the driver's seat is empty the next passenger takes it. Returns the driver. */
  Object *fill_driver_seat(Object *vehicle);
  /** The first passenger with an order drives. This also clears the seats of the dead. */
  Object *choose_vehicle_driver(Object *vehicle);
  /** Set all passengers on their seats. Who has just boarded comes nearer with each turn. */
  void move_passengers(Object *vehicle);
  void refresh_passenger_poses(Object *vehicle);
  /** Whether somebody within 6 cells is on his way to this vehicle. For a balloon, to any balloon. */
  u8 passenger_coming(const Object *vehicle);

  // The next five look only at the first vehicle of a cell, or the first boat or balloon
  Object *vehicle_in_cell(const Cell *cell);
  Object *boat_in_cell(const Cell *cell);
  Object *balloon_in_cell(const Cell *cell);
  /** A boat or balloon in this cell that the person can board now, or none. */
  Object *boarding_boat(const Object *person, const Cell *cell);
  Object *boarding_balloon(const Object *person, const Cell *cell);
  /** Nearest balloon with a distance in this range. */
  Object *nearest_free_balloon(const Object *person, const Position *from, i32 nearest, i32 farthest);
  /** Whether it has a free seat, can be boarded, and holds no other tribe. */
  u8 vehicle_can_board(const Object *vehicle, const Object *person);

  // Where it can stop, landing.cpp

  /** Whether people can get in and out where the vehicle is now. */
  u8 vehicle_boardable(const Object *vehicle);
  /** The same for a balloon, whatever its speed. */
  u8 balloon_can_board(const Object *balloon);
  /** Open water or flat beach, without another vehicle. */
  u8 vehicle_can_float(const Object *vehicle, const MapPoint *point);
  /** Without a balloon, whether an empty one could stay there. */
  u8 balloon_can_rest(const Object *balloon, const MapPoint *point);
  /** Boats land only on flat beach. */
  u8 vehicle_can_land(const Object *vehicle, const MapPoint *point);
  /** Whether no other vehicle is in a cell. */
  u8 vehicle_cell_free(PackedCell cell, const Object *vehicle);
  /** The nearest cell where a boat can float, up to 16 cells away. */
  u8 find_boat_landing(const Object *boat, const MapPoint *near, MapPoint *found);
  /** The same for a balloon. But it returns 0 when the balloon can stay where it is. */
  u8 find_balloon_landing(const Object *balloon, const MapPoint *near, MapPoint *found);
  /** The nearest cell where a vehicle can land. With a `person` one that he can reach, among the next four. */
  i8 find_vehicle_landing(Object *vehicle, const MapPoint *goal, MapPoint *waypoint, Object *person);
  /** A place beside the vehicle where a person can stand. If there is none, 0 and the place of the vehicle. */
  u8 find_vehicle_exit(const Object *vehicle, MapPoint *place);
  /** Look every 8 turns, or `at_once`, whether people can get out. `only_slow`: not at speed 12 or more. */
  u8 vehicle_unload_ready(Object *vehicle, i8 at_once, i8 only_slow);
  /** Move up to `step` units toward the place where it can stop. 0 when it is there. */
  u8 slide_to_landing(Object *vehicle, i32 step);
  /** Angle along the shore of a cell, or the given one if it has none. */
  u32 coast_heading(const MapPoint *point, u16 angle);
  /** Height at which a balloon flies over a place. */
  i32 balloon_height(const Object *balloon, const Position *place);
  void raise_vehicle_to_ground(Position *place);
}

inline u16 heading_along_shore(MapPoint point, u16 angle) {
  const i32 shore = terrain_of(cell_at(point.half_cell())).shore_direction;
  return shore < 0 ? angle & 2047 : ((shore + 4) & 7) * 256;
}

// What a vehicle asks of a cell to stop there. vehicles.cpp and landing.cpp put these together

inline bool is_open(const Cell &cell) { return !cell.has(CellFlag::building) && !cell.has(CellFlag::closed); }

inline bool is_ground(const Cell &cell) {
  return terrain_of(cell).is(Terrain::land) || terrain_of(cell).is(Terrain::coast);
}

/** An empty balloon does not stay over water. */
inline bool balloon_can_stay(const Cell &cell, const Object *balloon) {
  const bool has_crew = balloon && balloon->as_vehicle.passenger_count != 0;
  return (has_crew || is_ground(cell)) && !cell.has(CellFlag::scenery);
}
