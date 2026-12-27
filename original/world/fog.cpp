#include "draw/draw.h"
#include "paths/wood.h"
#include "records/interface.h"
#include "records/state.h"
#include "world/world.h"

/** Reveal a cell, and tell the searches for wood what stands there. Returns whether it was hidden. */
static bool reveal(Cell &cell) {
  if (cell.has(CellFlag::explored)) return false;
  const Object *wood = first_in(cell);
  while (wood && !is_wood(*wood)) wood = next_in_cell(*wood);
  cell.set(CellFlag::explored);
  if (wood) add_wood_to_searches(wood);
  return true;
}

static void shade_anew(PackedCell cell, i16 radius) {
  constexpr u8 detailed = 3;
  if (landscape_mode == detailed) update_cell_shading(cell, radius);
}

static void reveal_circle(HalfCell centre, u8 rings, bool with_shade) {
  const u8 search = start_cell_search(SearchType::rings, 0, 0, rings);
  if (search == 0) return;
  for (i32 x, y; next_search_cell(search, &x, &y);) {
    const HalfCell place = centre.moved(2 * x, 2 * y);
    if (reveal(cell_at(place)) && with_shade) shade_anew(place.packed(), 1);
  }
  end_cell_search(search);
}

// 00450610
GAME_FUNCTION void reveal_cells(i32 mode, PackedCell cell) {
  switch (mode) {
    case hide_map:
      for (Cell &hidden : game_state.cells) hidden.clear(CellFlag::explored);
      return shade_anew(PackedCell(0), map_cells / 2);
    case reveal_map:
      for (Cell &shown : game_state.cells) reveal(shown);
      return shade_anew(PackedCell(0), map_cells / 2);
    case reveal_around: return reveal_circle(unpacked(cell), 5, true);
    case reveal_wide: return reveal_circle(unpacked(cell), 14, false);
    case reveal_cell: reveal(cell_at(cell)); return shade_anew(cell, 1);
    case reveal_cell_unshaded: reveal(cell_at(cell)); return;
    default: return;
  }
}

void reveal_ahead(const Object &person, const Object &at) {
  MapPoint ahead = person.position.point();
  for (int step = 0; step < 5; step++) {
    if (!cell_at(ahead.half_cell()).has(CellFlag::explored))
      return reveal_cells(reveal_around, at.position.point().half_cell().corner().packed());
    ahead = moved_toward(ahead, person.heading, cell_size);
  }
}
