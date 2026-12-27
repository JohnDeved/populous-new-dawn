#include "../original.h"

// 00439480
/* Walk to the goal already set; true on arrival */

undefined1 walk_to_goal(T_person *person)

{
  bool bVar1;
  uint uVar2;
  uint uVar3;
  undefined1 uVar4;

  uVar4 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    start_walking(person);
  }
  if ((person->counter & 1) == 0) {
    uVar2 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar3 = (int)uVar2 >> 0x1f;
    if ((0x6f < (int)((uVar2 ^ uVar3) - uVar3)) ||
       (uVar2 = (int)(short)person->goal_y - (int)(short)person->y, uVar3 = (int)uVar2 >> 0x1f,
       bVar1 = true, 0x6f < (int)((uVar2 ^ uVar3) - uVar3))) {
      bVar1 = false;
    }
    if (bVar1) {
      uVar4 = 1;
    }
  }
  return uVar4;
}
