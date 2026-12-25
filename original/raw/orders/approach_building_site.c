#include "../original.h"

// 00438ca0
/* WARNING: Removing unreachable block (ram,0x00438d0a) */
/* WARNING: Removing unreachable block (ram,0x00438d14) */
/* Walk to the outside point of a T_building plan; true on arrival */

undefined1 approach_building_site(T_person *person,int param_2)

{
  ushort uVar1;
  uint uVar2;
  undefined1 uVar3;
  uint uVar4;
  short local_4;
  short local_2;

  uVar3 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    building_plan_outside_point(object_by_id[person->work_target],&local_4);
    set_planned_person_destination(person,&local_4);
    uVar4 = (uint)(ushort)(local_4 - person->x);
    uVar2 = (uint)(ushort)(local_2 - person->y);
    if (0x7fff < uVar4) {
      uVar4 = uVar4 - 0x10000;
    }
    if (0x7fff < uVar2) {
      uVar2 = uVar2 - 0x10000;
    }
    uVar1 = calc_angle(uVar4,-uVar2);
    uVar1 = uVar1 & 0x7ff;
    if ((person->flags2 & 0x80) != 0) {
      person->turn_x = uVar1;
    }
    person->heading = uVar1;
    if ((person->flags2 & 0x8000) != 0) {
      uVar1 = uVar1 + 0x400 & 0x7ff;
    }
    person->angle = uVar1;
    start_walking(person);
  }
  if ((person->counter & 1) == 0) {
    uVar4 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar2 = (int)uVar4 >> 0x1f;
    if (((int)((uVar4 ^ uVar2) - uVar2) < param_2 + 0x38) &&
       (uVar4 = (int)(short)person->goal_y - (int)(short)person->y, uVar2 = (int)uVar4 >> 0x1f,
       (int)((uVar4 ^ uVar2) - uVar2) < param_2 + 0x38)) {
      uVar3 = 1;
    }
  }
  return uVar3;
}
