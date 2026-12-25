#include "../original.h"

// 004393d0
/* WARNING: Removing unreachable block (ram,0x00439460) */
/* Walk backwards for the turns in timer, then stop; true when over */

undefined4 step_walk_backwards(T_person *person)

{
  ushort uVar1;
  short sVar2;
  undefined4 in_EAX;
  uint uVar3;
  undefined2 extraout_var;
  undefined1 uVar5;
  undefined4 uVar4;

  uVar5 = 0;
  uVar1 = person->assignment;
  uVar3 = CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if ((uVar1 & 0x10) != 0) {
    person->assignment = uVar1 & 0xffef;
    start_walking(person);
    uVar1 = person->heading;
    release_route((T_object *)person);
    person->turn_x = uVar1 + 0x400 & 0x7ff;
    uVar3 = person->flags2;
    person->flags2 = uVar3 | 0x80;
    uVar3 = uVar3 | 0x1080;
    person->flags2 = uVar3;
  }
  person->flags2 = person->flags2 | 0x8000;
  sVar2 = person->timer + -1;
  uVar4 = CONCAT22((short)(uVar3 >> 0x10),sVar2);
  person->timer = sVar2;
  if (sVar2 == 0) {
    stop_person_movement(person);
    uVar1 = person->heading;
    uVar4 = CONCAT22(extraout_var,uVar1);
    uVar3 = person->flags2;
    person->flags2 = uVar3 & 0xffff7fff;
    if ((uVar3 & 0x80) != 0) {
      person->turn_x = uVar1;
    }
    person->heading = uVar1;
    person->angle = uVar1;
    uVar5 = 1;
  }
  return CONCAT31((int3)((uint)uVar4 >> 8),uVar5);
}
