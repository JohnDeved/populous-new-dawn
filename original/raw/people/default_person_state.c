#include "../original.h"

// 00402e30
/* State a person returns to by model; in the final battle 39 for the Shaman */

byte default_person_state(T_object *object)

{
  if (((byte)game_state.game_flags & 2) == 0) {
    return person_types[object->model].default_state;
  }
  if (object->model == 7) {
    return 0x27;
  }
  return person_types[object->model].default_state;
}
