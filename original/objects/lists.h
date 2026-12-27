// The lists that objects are in. The original has these steps in many functions instead of a call.
#pragma once
#include "records/state.h"
#include "world/world.h"

inline Cell &cell_of(const Object &object) { return cell_at(object.position.point().half_cell()); }

/** Become the first in the list of a cell. */
inline void enter_cell(Object &object, HalfCell place) {
  Cell &cell = cell_at(place);
  object.cell_previous = ObjectId::none;
  object.cell_next = cell.first_object;
  if (cell.first_object != ObjectId::none) find(cell.first_object)->cell_previous = object.id;
  cell.first_object = object.id;
  object.set(Flag2::in_cell);
}

inline void leave_cell(Object &object) {
  if (object.cell_previous == ObjectId::none) cell_of(object).first_object = object.cell_next;
  else find(object.cell_previous)->cell_next = object.cell_next;
  if (object.cell_next != ObjectId::none) find(object.cell_next)->cell_previous = object.cell_previous;
  object.clear(Flag2::in_cell);
}

inline void put_out_light(const Object &object) {
  if (!object.has(Flag2::has_light)) return;
  for (TerrainLight &light : game_state.lights)
    if (light.belongs_to(object.id)) return clear_terrain_light(&light);
}
