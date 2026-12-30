#include "../original.h"

// 004d31f0
/* Idle pose, does not change speed */

void set_idle_pose(T_person *person)

{
  ushort uVar1;

  uVar1 = (person->cargo == 0) - 1 & 4;
  if (((person->flags2 & 0x80000) != 0) && (uVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
    uVar1 = 2;
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar1 * 9]);
  return;
}
