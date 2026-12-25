// What is under the pointer, for the conditions of default_key_bindings
#pragma once
#include "../original.h"

enum { NO_TOOL = 0, BUILDING_TOOL = 7, BOX_TOOL = 9, PEOPLE_TOOL = 0xc, SPELL_TOOL = 0xd, PRESS_PERSON = 0xf,
       PRESS_GROUND = 0x10, HELP_TOOL = 0x11 };  // pointer_tool

#define SMALL static inline __attribute__((always_inline))

SMALL T_object *living(uint16_t id)
{
  T_object *object = id ? object_by_id[id] : 0;
  return object && !(object->flags2 & 1) && object->class ? object : 0;
}

SMALL int on_target(void) { return pointer_target_flags & 1; }

// The building or plan of the player in the cell, if the cell has this flag
SMALL int own_building_in_cell(uint32_t flag)
{
  T_cell *cell = &game_state.cells[(target_cell_y >> 1) * 128 + (target_cell_x >> 1)];
  if (!on_target() || !(cell->flags & flag)) return 0;
  T_object *building = living(cell->building & 0x3ff);
  return building && building->tribe == player_tribe;
}

// An own vehicle with people in it, or 0
SMALL T_object *own_vehicle(void)
{
  T_object *vehicle = living(hovered_model);
  return vehicle && vehicle->class == 4 && vehicle->field_0x9e && vehicle->tribe == player_tribe ? vehicle : 0;
}
