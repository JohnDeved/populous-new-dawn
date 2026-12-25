#include "../original.h"

// 004d4ee0
/* Speed 0 and idle pose */

uint32_t stop_person_movement(T_person *person)

{
  ushort uVar1;

  person->speed = 0;
  uVar1 = (person->cargo == 0) - 1 & 4;
  if (((person->flags2 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
    uVar1 = 2;
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
  return;
}
