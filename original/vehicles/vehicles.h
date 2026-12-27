#pragma once
#include "records/objects.h"

extern "C" {
  /** A boat or balloon in this cell that the person can board now, or none. */
  Object *boarding_boat(const Object *person, const Cell *cell);
  Object *boarding_balloon(const Object *person, const Cell *cell);
  Object *boat_in_cell(const Cell *cell);
  /** Nearest balloon with a distance in this range. */
  Object *nearest_free_balloon(const Object *person, const Position *from, i32 nearest, i32 farthest);

  u8 vehicle_can_float(const Object *vehicle, const MapPoint *point);
  u8 vehicle_can_land(const Object *vehicle, const MapPoint *point);
  u8 vehicle_cell_free(PackedCell cell, const Object *vehicle);
  u8 vehicle_boardable(const Object *vehicle);
  u8 find_boat_landing(const Object *vehicle, const MapPoint *near, MapPoint *found);
  i8 find_vehicle_landing(Object *vehicle, MapPoint *goal, MapPoint *waypoint, i32 unknown);
  /** A place beside the vehicle where a person can stand. */
  u8 find_vehicle_exit(const Object *vehicle, MapPoint *place);
  i32 balloon_height(const Object *balloon, const Position *place);

  u8 board_vehicle(Object *person, Object *vehicle);
  /** Let a person jump out. */
  Object *launch_vehicle_person(Object *vehicle, Object *person, const MapPoint *to);
  /** A vehicle that was pushed drifts, spins and falls until friction stops it. */
  void step_vehicle_push(Object *vehicle);
  u8 leave_vehicle(Object *person, i8 anywhere);
  void raise_vehicle_to_ground(Position *place);
  /** Angle along the shore of a cell, or the given one if it has none. */
  u32 coast_heading(const MapPoint *point, u16 angle);
  void init_vehicle(Object *vehicle);
  void init_vehicle_state(Object *vehicle);
  void step_vehicle(Object *vehicle);
}
