#include "world.h"

struct Offset {
  i32 x, y;
};

/** Cell number `along` of the ring at distance `ring`, from the -x +y corner toward +x. */
static constexpr Offset on_ring(i32 ring, i32 along) {
  const i32 side = 2 * ring;
  if (along <= side) return {along - ring, ring};
  if (along <= 2 * side) return {ring, side + ring - along};
  if (along <= 3 * side) return {2 * side + ring - along, -ring};
  return {-ring, along - 3 * side - ring};
}

/** The same ring, begun at another corner. */
static constexpr Offset begun_at(SpiralStart start, Offset at) {
  switch (start) {
    case SpiralStart::plus_x_plus_y: return {at.y, -at.x};
    case SpiralStart::plus_x_minus_y: return {-at.x, -at.y};
    case SpiralStart::minus_x_minus_y: return {-at.y, at.x};
    default: return at;
  }
}

static_assert(on_ring(1, 0).x == -1 && on_ring(1, 0).y == 1 && on_ring(1, 7).x == -1 && on_ring(1, 7).y == 0);

// 0049c890
/** Number 0 is already outside the middle: ring 1 has 8 cells, ring 2 has 16 and so on. */
GAME_FUNCTION PackedCell spiral_cell(PackedCell centre, u32 number, SpiralStart start) {
  u32 ring = 1;
  while (number >= 8 * ring) number -= 8 * ring++;
  // The original walks round the ring to this cell. Its place follows from the number
  const Offset at = begun_at(start, on_ring(ring, number));
  return unpacked(centre).moved(2 * at.x, 2 * at.y).packed();
}
