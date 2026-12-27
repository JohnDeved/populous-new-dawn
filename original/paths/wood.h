// Searches for wood: who builds asks here where the nearest tree or log lies that he can reach.
#pragma once
#include "../records/state.h"

/** A cell of a block, and how far away it is. */
struct TimberCell {
  i16 distance;
  PackedCell cell;
};

/** What query_timber_search returns. */
enum class TimberAnswer : u8 { found = 0, wait = 1, no_search = 2, none = 3 };
/** What measure_timber_route returns. */
enum class TimberRoute : u32 { free = 0, none = 1, over_foreign_land = 2 };

extern "C" {
  // The searches, wood_searches.cpp
  void reset_timber_searches();
  void refresh_timber_search(i8 *search, PackedCell entrance, u16 angle, const Object *person);
  void keep_timber_search(i8 search);
  void end_timber_search(i8 *search, PackedCell entrance);
  void step_timber_searches();
  void expand_timber_search(TimberSearch *search);
  i32 check_timber_routes(i32 next, i32 left);
  TimberAnswer query_timber_search(i32 search, Object **wood, const Object *person, u8 wait_until_done,
                                   u8 skip_entrance);
  u8 timber_routes_checked(i8 search);
  u8 timber_available(i8 search, i8 outside);
  void update_timber_availability(TimberSearch *search);
  void add_timber_to_searches(const Object *wood);
  void invalidate_timber_routes(PackedCell cell, i16 radius);
  void convert_timber_links(i8 to_numbers);

  // What lies in a cell or block, wood_cells.cpp
  Object *first_timber_in_cell(const Cell *cell, TribeId tribe);
  u32 block_has_timber(PackedCell block, TribeId tribe);
  void ordered_timber_cells(TimberCell *cells, PackedCell from, PackedCell block);
  Object *choose_timber_in_block(const TimberSearch *search, const TimberCandidate *candidate, u8 skip_entrance,
                                 u8 skip_needed);
  bool timber_needed_by_neighbors(PackedCell cell, TribeId tribe);
  TimberRoute measure_timber_route(PackedCell from, PackedCell block, Object *person, i16 *length, TribeId tribe);
}

/** One of the four cells of a block, from its corner on. */
inline HalfCell cell_of_block(HalfCell corner, int number) {
  constexpr u8 x[4] = {0, 0, 2, 2}, y[4] = {0, 2, 2, 0};
  return corner.moved(x[number], y[number]);
}

inline bool is_wood(const Object &object) {
  return object.kind == Kind::scenery && unit_type_array_scenery[object.model].has_wood();
}

/** The first tree or log in a cell that this tribe knows, or none. */
inline Object *find_wood(const Cell &cell, TribeId tribe) {
  if (!is_known_to(tribe, cell)) return nullptr;
  Object *object = find(cell.first_object);
  while (object && !is_wood(*object)) object = next_in_cell(*object);
  return object;
}
