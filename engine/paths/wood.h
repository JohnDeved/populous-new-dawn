// Searches for wood: who builds asks here where the nearest tree or log lies that he can reach.
#pragma once
#include "records/state.h"

/** A cell of a block, and how far away it is, in half cells. */
struct WoodCell {
  i16 distance;
  PackedCell cell;
};
static_assert(sizeof(WoodCell) == 4);

enum class WoodAnswer : u8 { found, wait, no_search, none };
enum class WoodRoute : u32 { free, none, over_foreign_land };

extern "C" {
  // The searches, wood_searches.cpp. A search is known by its number, -1 is none

  void reset_wood_searches();
  /**
   * Find or begin the search for an entrance. `remembered` is where the building keeps its number. `person` is the
   * one whose way is measured.
   */
  void refresh_wood_search(i8 *remembered, PackedCell entrance, u16 angle, const Object *person);
  /** Somebody still needs it. Without this or a question it ends after 320 turns. */
  void keep_wood_search(i8 search);
  void end_wood_search(i8 *remembered, PackedCell entrance);
  /** Once a turn: let some searches look further, check some routes, and end the forgotten ones. */
  void step_wood_searches();
  /** Look at the next rings around the entrance, and note the blocks with wood. */
  void expand_wood_search(WoodSearch *search);
  /** Check `left` routes, from search number `next` on. Returns where to go on the next time. */
  i32 check_wood_routes(i32 next, i32 left);
  /** The best wood that somebody can get, for `person`. */
  WoodAnswer query_wood_search(i32 number, Object **wood, const Object *person, u8 wait_until_done, u8 skip_entrance);
  /** Whether no block waits for a route check. */
  u8 wood_routes_checked(i8 search);
  /** Whether a search has found wood, or wood outside of the entrance's cell. */
  u8 wood_available(i8 search, i8 outside);
  /** Note whether there is wood, and whether some of it lies outside of the entrance's cell. */
  void update_wood_availability(WoodSearch *search);
  /** Tell all searches in reach about new wood. */
  void add_wood_to_searches(const Object *wood);
  /** The ground has changed, so the searches near it check their routes again. */
  void invalidate_wood_routes(PackedCell cell, i16 radius);
  /** In a saved file the links between records are numbers. 1 makes numbers of them, 0 links. */
  void convert_wood_links(i8 to_numbers);

  // What lies in a cell or block, wood_cells.cpp

  Object *first_wood_in_cell(const Cell *cell, TribeId tribe);
  /** Whether the tribe knows of wood in one of the four cells. */
  u32 block_has_wood(PackedCell block, TribeId tribe);
  /** The four cells of a block, the nearest to a place first. */
  void ordered_wood_cells(WoodCell *cells, PackedCell from, PackedCell block);
  /** The first free tree or log of a block, from the nearest cell on. */
  Object *choose_wood_in_block(const WoodSearch *search, const WoodCandidate *candidate, u8 skip_entrance,
                               u8 skip_needed);
  /** Whether the buildings around with their door here need all the free wood in this cell. */
  bool wood_needed_by_neighbors(PackedCell cell_number, TribeId tribe);
  /** Length of the route to the wood in a block, in steps of the walking grid. */
  WoodRoute measure_wood_route(PackedCell from, PackedCell block, Object *person, i16 *length, TribeId tribe);
}

/** One of the four cells of a block, from its corner on. */
inline HalfCell cell_of_block(HalfCell corner, int number) {
  constexpr u8 x[4] = {0, 0, 2, 2}, y[4] = {0, 2, 2, 0};
  return corner.moved(x[number], y[number]);
}

inline bool is_wood(const Object &object) {
  return object.kind == Kind::scenery && scenery_types[object.model].has_wood();
}

/** The first tree or log in a cell that this tribe knows, or none. */
inline Object *find_wood(const Cell &cell, TribeId tribe) {
  if (!is_known_to(tribe, cell)) return nullptr;
  Object *object = find(cell.first_object);
  while (object && !is_wood(*object)) object = next_in_cell(*object);
  return object;
}
