#include "movement/movement.h"

// Places in a velocity
constexpr int x = 0, height = 1, y = 2;

// 004e6a70
GAME_FUNCTION void move_by_angle(Position *place, u16 angle, i16 distance) {
  *place = moved_toward(*place, angle, distance);
}

// 004e6ac0
GAME_FUNCTION void move_by_heading_and_pitch(Position *place, u16 heading, u16 pitch, i32 distance) {
  *place = flown(*place, heading, pitch, distance, distance);
}

// 004e6b40
GAME_FUNCTION void move_by_pitch_and_heading_split(Position *place, u16 heading, u16 pitch, i32 distance,
                                                   i32 height_distance) {
  *place = flown(*place, heading, pitch, distance, height_distance);
}

// 004e94f0
GAME_FUNCTION void add_velocity(i16 *velocity, i32 speed, u32 angle) {
  velocity[x] += x_part(angle, speed);
  velocity[y] += y_part(angle, speed);
}

// 004e93f0
GAME_FUNCTION void ground_velocity(i16 *velocity, const Position *place, i32 speed, u32 heading) {
  if (speed == 0) return;
  const MapPoint here = place->point(), ahead = moved_toward(here, heading, 32);
  const i32 ground = calc_point_height(here.x, here.y);
  const i32 drop = ground - calc_point_height(ahead.x, ahead.y);
  // Up to twice as fast. Level ground counts like the gentlest way down
  const i32 change = limited(absolute(drop), 1, 16) * 16 * speed >> 8;
  const i32 slowest = 3;
  const i32 way = larger(drop < 0 ? speed - change : speed + change, slowest);
  velocity[x] += x_part(heading, way);
  velocity[y] += y_part(heading, way);
}

// 00401ac0
GAME_FUNCTION void add_velocity_to_position(const i16 *velocity, Position *place) {
  place->x += velocity[x];
  place->height += velocity[height];
  place->y += velocity[y];
}

// 004e9650
GAME_FUNCTION void apply_friction(i16 *velocity, i32 friction) {
  velocity[x] = slowed(velocity[x], friction);
  velocity[y] = slowed(velocity[y], friction);
}

// 004e96d0
GAME_FUNCTION void clear_downward_velocity(i16 *velocity) {
  if (velocity[height] < 0) velocity[height] = 0;
}

// 004e96f0
GAME_FUNCTION void clear_horizontal_velocity(i16 *velocity) { velocity[x] = velocity[y] = 0; }

// 004e9700
GAME_FUNCTION void clear_push_velocity(Object *object) { object->push_x = object->push_height = object->push_y = 0; }

static void limit(i16 *velocity, i32 most, i32 most_height) {
  velocity[x] = limited(velocity[x], -most, most);
  velocity[y] = limited(velocity[y], -most, most);
  velocity[height] = limited(velocity[height], -most_height, most_height);
}

// 004e7980
GAME_FUNCTION void limit_push_velocity(const Object *object, i16 *velocity) {
  const MovementType &movement = movement_of(*object);
  limit(velocity, movement.push_limit, movement.push_height_limit);
}

// 004e78f0
GAME_FUNCTION void limit_walk_velocity(const Object *object, i16 *velocity) {
  const MovementType &movement = movement_of(*object);
  limit(velocity, movement.walk_limit, movement.climb_limit);
}

/** Three eighths of a height difference. */
static i16 slide(i16 difference) { return difference * 3 >> 3; }

// 004ebd10
GAME_FUNCTION void terrain_slope_velocity(const Position *place, i16 *velocity) {
  const HalfCell cell = place->point().half_cell();
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(cell);
  const i32 along_x = place->x % cell_size / 2, along_y = place->y % cell_size / 2;
  // Each triangle has one side along x and one along y
  const bool across = cell_at(cell).has(CellFlag::splits_across);
  const bool has_side_at_own_y = across ? along_x + along_y < 256 : along_x > along_y;
  const bool has_side_at_own_x = across == has_side_at_own_y;
  velocity[x] = slide(has_side_at_own_y ? own - plus_x : plus_y - plus_xy);
  velocity[y] = slide(has_side_at_own_x ? own - plus_y : plus_x - plus_xy);
  velocity[height] = 0;
}

// 004ebc20
GAME_FUNCTION void terrain_drift(const Position *place, i16 *velocity) {
  constexpr i32 aside = 76;
  const auto [at_x, at_y, at_height] = *place;
  const Position plus_y{at_x, u16(at_y + aside), at_height}, plus_x{u16(at_x + aside), at_y, at_height};
  const Position minus_y{at_x, u16(at_y - aside), at_height}, minus_x{u16(at_x - aside), at_y, at_height};
  i16 at_plus_y[3], at_plus_x[3], at_minus_y[3], at_minus_x[3];
  terrain_slope_velocity(&plus_y, at_plus_y);
  terrain_slope_velocity(&plus_x, at_plus_x);
  terrain_slope_velocity(&minus_y, at_minus_y);
  terrain_slope_velocity(&minus_x, at_minus_x);
  terrain_slope_velocity(place, velocity);
  // Between two slopes that face each other nothing slides
  if (at_plus_x[x] < 0 && at_minus_x[x] > 0) velocity[x] = 0;
  if (at_plus_y[y] < 0 && at_minus_y[y] > 0) velocity[y] = 0;
}
