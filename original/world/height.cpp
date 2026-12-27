#include "../records/state.h"
#include "world.h"

/** Part of a height difference, `share` of 256. */
static i32 slope(i32 difference, i32 share) { return difference * share >> 8; }

// 0044e940
/** On the triangle of the cell that lies under the point. */
GAME_FUNCTION i16 calc_point_height(u16 x, u16 y) {
  const HalfCell place{u8(x >> 8), u8(y >> 8)};
  const auto [own, plus_y, plus_xy, plus_x] = corner_heights(place);
  // Place inside the cell, in 256 parts of its side
  const i32 along_x = x % cell_size / 2, along_y = y % cell_size / 2;

  // Each of the two slopes is rounded down on its own
  if (!cell_at(place).has(CellFlag::splits_across)) {
    if (along_y < along_x) return own + slope(plus_x - own, along_x) + slope(plus_xy - plus_x, along_y);
    return own + slope(plus_y - own, along_y) + slope(plus_xy - plus_y, along_x);
  }
  if (along_x + along_y < 256) return own + slope(plus_x - own, along_x) + slope(plus_y - own, along_y);
  return plus_xy + slope(plus_x - plus_xy, 256 - along_y) + slope(plus_y - plus_xy, 256 - along_x);
}
