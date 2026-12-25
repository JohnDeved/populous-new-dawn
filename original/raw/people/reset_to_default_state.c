#include "../original.h"

// 004d3e30
/* Stop and enter the default state unless locked */

undefined4 reset_to_default_state(T_person *person)

{
  byte bVar1;

  cancel_obstacle_steering((T_object *)person);
  if ((person->flags2 & 0x100000) != 0) {
    return 0;
  }
  person->previous_state = person->state;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar1 = person->model;
  }
  else {
    bVar1 = person->model;
    if (bVar1 == 7) {
      bVar1 = 0x27;
      goto LAB_004d3e7d;
    }
  }
  bVar1 = person_types[bVar1].default_state;
LAB_004d3e7d:
  empty_unit_function(person);
  person->state = bVar1;
  init_object_state((T_object *)person);
  return 1;
}
