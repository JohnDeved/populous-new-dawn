#include "math/math.h"
#include "movement/movement.h"

// 004e9b70
GAME_FUNCTION i16 angle_distance(i16 a, i16 b) { return angle_between(a, b); }

// 004e9ba0
GAME_FUNCTION u16 turn_direction(i16 to, i16 from) { return shorter_turn(to, from); }

// 004e6c80
GAME_FUNCTION u16 turn_angle_toward(i16 angle, i16 wanted, i16 most) {
  return most < angle_between(wanted, angle) ? turned(angle, wanted, most) : wanted;
}

// 004e6bc0
GAME_FUNCTION u16 turn_toward_point(const MapPoint *from, const MapPoint *to, i16 angle, i16 most) {
  i32 turn = direction_to(*from, *to) - angle;
  const i32 size = absolute(turn);
  // A mistake of the original: when the short way leads over 0, it always turns to lower angles
  if (size > 1024) turn = size > 2048 ? 4096 - size : -size;
  const i32 side = turn == 0 ? 0 : turn < 0 ? -1 : 1;
  return (side * smaller(size, most) + angle) & 2047;
}

// 004e7f00
GAME_FUNCTION void direction_to_3d(u16 *heading, u16 *pitch, const Position *from, const Position *to) {
  const i32 x = way_round(from->x, to->x), y = way_round(from->y, to->y);
  const i32 climb = to->height - from->height;
  *heading = calc_angle(x, -y) & 2047;
  *pitch = calc_angle(larger(absolute(x), absolute(y)), -2 * climb) & 2047;
}

/** Distance on one axis. When the way leads over the edge of the map it is 1 too small. */
static i32 distance_on_axis(i16 a, i16 b) {
  const i32 straight = distance(a, b);
  return straight > 0x7fff ? 0xffff - straight : straight;
}

// 004e7a10
GAME_FUNCTION u8 positions_overlap(const MapPoint *a, i32 a_size, const MapPoint *b, i32 b_size) {
  const i32 reach = a_size + b_size;
  return distance_on_axis(a->x, b->x) < reach && distance_on_axis(a->y, b->y) < reach;
}

// 004e9d60
GAME_FUNCTION void empty_4e9d60() {}

// 004e9d70
GAME_FUNCTION void empty_4e9d70(void *) {}
