#include "../original.h"

// 004394e0
/* Walk until the goal is reached or timer runs out; true when over */

undefined1 walk_to_goal_timed(T_person *person)

{
  short *psVar1;
  bool bVar2;
  uint uVar3;
  uint uVar4;
  undefined1 uVar5;

  uVar5 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    start_walking(person);
  }
  if ((person->counter & 1) == 0) {
    uVar3 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar4 = (int)uVar3 >> 0x1f;
    if ((0x6f < (int)((uVar3 ^ uVar4) - uVar4)) ||
       (uVar3 = (int)(short)person->goal_y - (int)(short)person->y, uVar4 = (int)uVar3 >> 0x1f,
       bVar2 = true, 0x6f < (int)((uVar3 ^ uVar4) - uVar4))) {
      bVar2 = false;
    }
    if (bVar2) {
      uVar5 = 1;
    }
  }
  psVar1 = &person->timer;
  *psVar1 = *psVar1 + -1;
  if (*psVar1 == 0) {
    uVar5 = 1;
  }
  return uVar5;
}
