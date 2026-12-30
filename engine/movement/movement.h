// How objects move by themselves: walking, falling, being pushed, sailing and flying.
#pragma once
#include "records/state.h"
#include "world/world.h"

extern "C" {
  // One turn of movement, physics.cpp

  /** For people, creatures and loose wood: along their route, or through the air. */
  void step_physics(Object *object);
  /** The same for effects, trails, debris and rolling rocks. */
  void move_effect(Object *object);
  /** Only the push and gravity, for an Angel in flight. `place` is where the object is then. */
  void step_push(Object *object, Position *place);
  /** End a jump, fall or slide as soon as the object stands firmly, and let it go on with something. */
  void settle_person(Object *object, const Position *place);

  // vehicles.cpp

  void step_boat_physics(Object *boat);
  void step_balloon_physics(Object *balloon);
  /** Move a balloon toward the height that the ground ahead asks for. */
  void adjust_balloon_height(Object *balloon);
  /** Move a vehicle straight on, if nothing is in its way. */
  void coast_vehicle(Object *vehicle);

  // What stops an object, obstacles.cpp

  /** Whether the ground is too steep for an object. */
  bool ground_not_walkable(const Position *place, const Object *object);
  /** Let an object slide when nobody can stand on its ground, and say whether that is so. */
  u8 fall_if_unsupported(Object *object);
  /** The same, but only if it was pushed or its ground has changed. */
  void mark_person_airborne(Object *object);
  /**
   * Take a place out of buildings and blocking scenery, against the push of the object. With `reverse` the push
   * turns round on one axis.
   */
  void bounce_off_obstacle(Object *object, Position *place, i8 reverse);
  /** Look for a free way past an obstacle, to both sides in turn. It gives a new heading and `place`, or 0. */
  u8 steer_around_obstacle(Object *object, Position *place);
  /** Once a turn: go on around the obstacle or out of the building, or see that it is over. */
  void step_obstacle_steering(Object *object);
  void cancel_obstacle_steering(Object *object);

  // Points, velocities.cpp

  void move_by_angle(Position *place, u16 angle, i16 distance);
  /** Pitch 0 is up and 1024 is down. The height changes by half as much. */
  void move_by_heading_and_pitch(Position *place, u16 heading, u16 pitch, i32 distance);
  void move_by_pitch_and_heading_split(Position *place, u16 heading, u16 pitch, i32 distance, i32 height_distance);

  // Velocities. Each is three numbers: x, height and y, such as push_x, push_height and push_y of an object

  /** Add a speed in this direction. */
  void add_velocity(i16 *velocity, i32 speed, u32 angle);
  /** Add the speed of somebody who walks. He is slower uphill and faster downhill. */
  void ground_velocity(i16 *velocity, const Position *place, i32 speed, u32 heading);
  void add_velocity_to_position(const i16 *velocity, Position *place);
  /** Slow down on x and y. */
  void apply_friction(i16 *velocity, i32 friction);
  void clear_downward_velocity(i16 *velocity);
  void clear_horizontal_velocity(i16 *velocity);
  void clear_push_velocity(Object *object);
  void limit_push_velocity(const Object *object, i16 *velocity);
  void limit_walk_velocity(const Object *object, i16 *velocity);
  /** Slide of the ground's triangle under a place. */
  void terrain_slope_velocity(const Position *place, i16 *velocity);
  /** Slide of the ground at a place. Nothing slides between two slopes that face each other. */
  void terrain_drift(const Position *place, i16 *velocity);

  // Angles, angles.cpp

  /** The shorter way between two angles, without a sign. */
  i16 angle_distance(i16 a, i16 b);
  /** Which way is shorter: -1, 0 or 1. */
  u16 turn_direction(i16 to, i16 from);
  /** Turn an angle by `most` at most. */
  u16 turn_angle_toward(i16 angle, i16 wanted, i16 most);
  /** Turn an angle toward a point. Only for the rewards that fly to the panel. */
  u16 turn_toward_point(const MapPoint *from, const MapPoint *to, i16 angle, i16 most);
  /** Heading and pitch from one place to another. */
  void direction_to_3d(u16 *heading, u16 *pitch, const Position *from, const Position *to);
  /** Whether two squares overlap. The sizes are half their sides. */
  u8 positions_overlap(const MapPoint *a, i32 a_size, const MapPoint *b, i32 b_size);

  // They do nothing. The camera calls them
  void empty_4e9d60();
  void empty_4e9d70(void *unused);
}

// The original repeats the following in most places instead of a call

/** The shorter way between two angles, without a sign. */
constexpr i16 angle_between(i16 a, i16 b) {
  const i32 straight = distance(a, b);
  return straight > 1024 ? 2048 - straight : straight;
}

/** The turn from one angle to another, by the shorter way. */
constexpr i16 turn_between(i16 from, i16 to) {
  const i16 turn = to - from;
  return turn > 1024 ? turn - 2048 : turn < -1024 ? turn + 2048 : turn;
}

/** Which way is shorter: -1, 0 or 1. */
constexpr i32 shorter_turn(i16 to, i16 from) {
  i32 turn = to - from;
  if (turn == 0) return 0;
  if (absolute(turn) > 1024) turn += turn < 0 ? 2048 : -2048;
  return turn < 0 ? -1 : 1;
}

/** An angle after a turn of `most` at most. */
constexpr u16 turned(i16 from, i16 to, i32 most) {
  return (from + shorter_turn(to, from) * smaller(angle_between(to, from), most)) & 2047;
}

constexpr u16 opposite_angle(u16 angle) { return (angle + 1024) & 2047; }

/** Where a body looks that moves in a direction. */
inline u16 angle_when_moving(const Object &object, u16 heading) {
  return object.has(Flag2::walks_backwards) ? opposite_angle(heading) : heading;
}

/** Turn somebody at once. */
inline void face(Object &person, u16 angle) {
  if (person.has(Flag2::turns_to_angle)) person.turn_to.x = angle;
  person.heading = angle;
  person.angle = angle_when_moving(person, angle);
}

/** A push after friction. */
constexpr i16 slowed(i32 push, i32 friction) {
  if (absolute(push) < friction) return 0;
  return push > 0 ? push - friction : push + friction;
}

/** Keep a velocity of three numbers within its limits, up and down alike. */
inline void limit_velocity(i16 *velocity, i32 most, i32 most_height) {
  velocity[0] = limited(velocity[0], -most, most);
  velocity[1] = limited(velocity[1], -most_height, most_height);
  velocity[2] = limited(velocity[2], -most, most);
}

/** Whether the ground at a point is too steep for an object. Small things have a limit of their own. */
inline bool is_too_steep(const Object &object, MapPoint point) {
  const MovementType &movement = movement_of(object);
  if (movement.has(MovementFlag::own_slope_limit)) return movement.slope_limit < terrain_triangle_height_range(&point);
  return !is_walkable(point.half_cell());
}

/** Stop walking around an obstacle or out of a building, and turn to the goal again. */
inline void stop_steering(Object &object) {
  object.clear(Flag2::steers);
  object.clear(Flag2::leaves_building);
  object.set(Flag2::turns_now);
  object.motion_timer = 0;
}
