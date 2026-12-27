// How objects move by themselves: walking, falling, being pushed.
#pragma once
#include "records/objects.h"

extern "C" {
  /** One turn of movement for people and loose wood, along their route or through the air. */
  void step_physics(Object *object);
  /** The same for effects, trails, debris and rolling rocks. */
  void move_effect(Object *object);
  void step_boat_physics(Object *boat);
  void step_balloon_physics(Object *balloon);
  /** Move a balloon toward the height that the ground ahead asks for. */
  void adjust_balloon_height(Object *balloon);
  void coast_vehicle(Object *vehicle);
  /** Put an object into the air when nobody can stand on its ground, and say whether that is so. */
  u8 fall_if_unsupported(Object *object);

  void move_by_angle(Position *place, u16 angle, i16 distance);
  /** Add a speed in this direction to a velocity of x, height, y. */
  void add_velocity(i16 *velocity, i32 speed, u32 angle);
  void clear_push_velocity(Object *object);
  void cancel_obstacle_steering(Object *object);

  /** The shorter way between two angles, without a sign. */
  i16 angle_distance(i16 a, i16 b);
  /** Which way is shorter: -1, 0 or 1. */
  u16 turn_direction(i16 to, i16 from);
}
