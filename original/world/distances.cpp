#include "world/world.h"

static i32 squared(i32 number) { return number * number; }

static i32 squared_distance(MapPoint a, MapPoint b) {
  return squared(way_round(a.x, b.x)) + squared(way_round(a.y, b.y));
}

// 004503f0
GAME_FUNCTION i32 calc_distance_toroidal(const MapPoint *a, const MapPoint *b) {
  return isqrt(squared_distance(*a, *b));
}

// 00450450
GAME_FUNCTION i32 calc_squared_distance_toroidal(const Position *a, const Position *b) {
  return squared_distance(a->point(), b->point());
}

// 004504b0
GAME_FUNCTION i32 distance_squared_3d(const Position *a, const Position *b) {
  return squared_distance(a->point(), b->point()) + squared(b->height - a->height);
}

// 00450520
GAME_FUNCTION i32 calc_distance_3d(const Position *a, const Position *b) {
  return isqrt(squared_distance(a->point(), b->point()) + squared(b->height - a->height));
}

// 00450590
GAME_FUNCTION i32 half_cell_distance_squared(PackedCell a, PackedCell b) {
  const HalfCell from = unpacked(a), to = unpacked(b);
  return squared(distance_round(from.x, to.x)) + squared(distance_round(from.y, to.y));
}

// 0049c720
GAME_FUNCTION i32 cell_distance_squared(PackedCell a, PackedCell b) {
  const HalfCell from = unpacked(a), to = unpacked(b);
  return squared(distance_round(from.x, to.x) / 2) + squared(distance_round(from.y, to.y) / 2);
}

// 00450370
GAME_FUNCTION u32 cell_distance(PackedCell a, PackedCell b) {
  const HalfCell from = unpacked(a), to = unpacked(b);
  return isqrt(squared(distance_round(from.x, to.x) * 256) + squared(distance_round(from.y, to.y) * 256));
}

// 00401000
GAME_FUNCTION i32 wrapped_coordinate_difference(u32 to, u32 from) {
  const i32 straight = u16(to) - u16(from);
  if (absolute(straight) < 0x8000) return straight;
  return straight > 0 ? straight - 0x10000 : straight + 0x10000;
}

/** From there the shorter way on an axis leads upward. */
static i32 begin_of_way(i32 a, i32 b) { return distance(a, b) < 128 ? smaller(a, b) : larger(a, b); }

// 0044fcb0
GAME_FUNCTION void wrapped_cell_rectangle(u32 *rectangle, PackedCell a, PackedCell b) {
  const HalfCell from = unpacked(a).corner(), to = unpacked(b).corner();
  rectangle[0] = begin_of_way(from.x, to.x);
  rectangle[1] = begin_of_way(from.y, to.y);
  rectangle[2] = distance_round(from.x, to.x);
  rectangle[3] = distance_round(from.y, to.y);
}
