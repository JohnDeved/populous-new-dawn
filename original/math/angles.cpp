#include "math.h"

extern "C" {
  extern const i16 angles_by_ratio[257];
  extern const u16 square_root_starts[32];
}

/** Angle between a direction and the axis it is closer to, 0 to 256. */
static i32 angle_from_axis(i32 along, i32 across) { return angles_by_ratio[u32(across << 8) / u32(along)]; }

// 00586074
GAME_FUNCTION u16 calc_angle(i32 x, i32 y) {
  if (x == 0 && y == 0) return 0;
  const i32 width = size_of(x), height = size_of(y);
  const i32 from_y_axis = width < height ? angle_from_axis(height, width) : 512 - angle_from_axis(width, height);
  if (x < 0) return (y < 0 ? 2048 - from_y_axis : 1024 + from_y_axis) & 2047;
  return (y < 0 ? from_y_axis : 1024 - from_y_axis) & 2047;
}

// 0049bb20
/** Place of one of `steps` points on a circle, from its middle. */
GAME_FUNCTION void circle_point(i32 radius, i32 steps, i32 index, i32 *x, i32 *y) {
  const i32 angle = index * 2048 / steps;
  *x = maybe_cos[angle] * radius >> 16;
  *y = maybe_sin[angle] * radius >> 16;
}

// 00586000
GAME_FUNCTION u32 isqrt(u32 number) {
  if (number == 0) return 0;
  const int highest_bit = 31 - __builtin_clz(number);
  u32 root = square_root_starts[highest_bit];
  while (i32(number / root) < i32(root)) root = (root + number / root) / 2;
  return root;
}
