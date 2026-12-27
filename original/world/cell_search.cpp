// Searches ring by ring around a place. The rings and the order of their cells come from a file.
#include "files/files.h"
#include "records/interface.h"
#include "records/state.h"
#include "world/world.h"

/** Go to the cell of the ring that lies in the direction of the search. */
static void begin_ring(CellSearch &search) {
  const CellRing &ring = ring_search_table.rings[search.ring];
  search.step = 0;
  search.ring_end = ring.first + 2 * ring.count;
  search.next_cell = ring.first + ring.count * search.angle / 2048 * 2;
}

// 0049a2f0
GAME_FUNCTION u8 start_cell_search(SearchType type, u16 angle, u8 first_ring, u8 last_ring) {
  constexpr i32 last = RingTable::most_rings - 1;
  for (u8 slot = 1; slot < most_cell_searches; slot++) {
    CellSearch &search = cell_searches[slot];
    if (search.is_used) continue;
    search.is_used = true;
    search.type = type;
    const i32 first = smaller(first_ring, last);
    search.ring = first;
    search.last_ring = limited(last_ring, first, last);
    if (type == SearchType::squares) {
      search.radius = first;
      search.side = 3;
      search.step = 0;
    } else {
      search.angle = angle & 2047;
      begin_ring(search);
    }
    return slot;
  }
  return 0;
}

/** Read a cell from the table and go on. False at the end of the last ring. */
static bool next_on_ring(CellSearch &search, i32 *x, i32 *y) {
  const CellRing &ring = ring_search_table.rings[search.ring];
  const i8 *const cell = ring_search_table.cells[0] + search.next_cell;
  const i32 cell_x = cell[0], cell_y = cell[1];
  // One too many: after a whole round the first cell of the ring comes again. Only the last ring stops there
  if (++search.step > ring.count) {
    if (++search.ring > search.last_ring) return false;
    begin_ring(search);
  } else {
    search.next_cell += 2;
    if (search.next_cell >= search.ring_end) search.next_cell = ring.first;
  }
  *x = cell_x;
  *y = cell_y;
  return true;
}

/** The same for squares, side by side. Nobody uses them. */
static bool next_on_square(CellSearch &search, i32 *x, i32 *y) {
  const i32 radius = search.radius, along = search.step - radius;
  const u8 side = search.side;
  if (++search.step >= 2 * radius) {
    search.step = 0;
    if (++search.side > 3) {
      search.side = 0;
      if (++search.radius > search.last_ring) return false;
    }
  }
  *x = side == 0 ? along : side == 1 ? radius : side == 2 ? -along : -radius;
  *y = side == 0 ? radius : side == 1 ? -along : side == 2 ? -radius : along;
  return true;
}

// 0049a3f0
GAME_FUNCTION i8 next_search_cell(u8 number, i32 *x, i32 *y) {
  CellSearch &search = cell_searches[number];
  return search.type == SearchType::squares ? next_on_square(search, x, y) : next_on_ring(search, x, y);
}

// 0049a5d0
GAME_FUNCTION void end_cell_search(u8 search) { cell_searches[search].is_used = false; }

// 0049c7a0
GAME_FUNCTION void list_cells_around(const MapPoint *point, FoundCell *cells, i32 *count) {
  *count = 0;
  const u8 search = start_cell_search(SearchType::rings, 0, 0, 3);
  if (search == 0) return;
  const HalfCell centre = point->half_cell().corner();
  i32 found = 0;
  for (i32 x, y; next_search_cell(search, &x, &y); found++) {
    const HalfCell place = centre.moved(2 * x, 2 * y);
    cells[found].cell = &cell_at(place);
    cells[found].place = place.packed();
  }
  cell_searches[search].is_used = false;
  *count = found;
}

// 0049a5f0
GAME_FUNCTION void load_ring_search_table() {
  i32 length;
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer, "data/MWSEARCH.DAT");
  read_file_to_mem(global_string_buffer, &ring_search_table, sizeof(RingTable), &length);
}
