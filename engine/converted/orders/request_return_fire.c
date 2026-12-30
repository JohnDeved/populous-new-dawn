#include "../original.h"

// 00520610
/* Mark a Firewarrior hit by a shot to turn on the shooter, if his state and order allow it */

void request_return_fire(T_person *person,int param_2)

{
  bool bVar1;

  bVar1 = false;
  if ((0 < person->life) && ((person_state_types[person->state].flags & 0x800) != 0)) {
    if ((person->state != 10) || ((order_types[person->order_state].flags & 0x400000) != 0)) {
      bVar1 = true;
    }
    if ((bVar1) && (person->disguise == 0)) {
      person->flags3 = person->flags3 | 0x10000;
      person->target = *(ushort *)(param_2 + 0x24);
    }
  }
  return;
}
