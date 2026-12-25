#include "../original.h"

// 004dab60
/* 24 turns of turning left and right */

undefined4 step_angel_look_around(T_person *person)

{
  ushort uVar1;
  uint uVar2;
  short sVar3;
  undefined4 uVar4;

  uVar1 = person->assignment;
  if ((uVar1 & 0x10) != 0) {
    person->route_step = 0;
    person->anchor_x = 4;
    person->orders[7] = 0x10;
    person->timer = 0x18;
    person->assignment = uVar1 & 0xffef;
    sVar3 = height_of_thing_at(person->x,person->y);
    uVar1 = person->heading;
    person->anchor_y = person->order_cell + sVar3;
    release_route((T_object *)person);
    person->turn_x = uVar1;
    uVar2 = person->flags2;
    person->flags2 = uVar2 | 0x80;
    person->flags2 = uVar2 | 0x1080;
  }
  uVar4 = turn_angle_toward(person->angle,
                            person->heading +
                            (-(ushort)((person->counter & 0x10) == 0) & 0xff1e) + 0x71 & 0x7ff,0x38)
  ;
  person->angle = (ushort)uVar4;
  sVar3 = person->timer + -1;
  person->timer = sVar3;
  return CONCAT31((int3)(CONCAT22((short)((uint)uVar4 >> 0x10),sVar3) >> 8),sVar3 < 1);
}
