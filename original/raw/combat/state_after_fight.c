#include "../original.h"

// 00518560
/* Get the state a person takes once his fight is gone, or 0 while it exists */

uint state_after_fight(T_person *person)

{
  byte bVar1;
  T_object *poVar2;
  uint uVar3;
  T_object *poVar4;

  uVar3 = 0;
  poVar4 = (T_object *)0x0;
  if (((person->fight != 0) && (poVar2 = object_by_id[person->fight], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar4 = poVar2;
  }
  if (poVar4 == (T_object *)0x0) {
    if (((byte)game_state.game_flags & 2) != 0) {
      bVar1 = person->model;
      if (bVar1 == 7) {
        return 0x27;
      }
      return CONCAT31((int3)((uint)bVar1 * 5 >> 8),person_types[bVar1].default_state);
    }
    uVar3 = (uint)person_types[person->model].default_state;
  }
  return uVar3;
}
