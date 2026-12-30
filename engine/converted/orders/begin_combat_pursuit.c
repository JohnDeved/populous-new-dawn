#include "../original.h"

// 00520300
/* WARNING: Removing unreachable block (ram,0x00520349) */
/* WARNING: Removing unreachable block (ram,0x00520353) */
/* Walk toward a chosen target; a Firewarrior who can already shoot stops instead */

undefined1 begin_combat_pursuit(T_person *person,T_order *order,int target)

{
  byte bVar1;
  T_object *poVar2;
  char cVar3;
  bool bVar4;
  ushort uVar5;
  uint uVar6;
  uint uVar7;
  undefined1 local_5;
  short local_4 [2];

  local_5 = 0;
  person->assignment = person->assignment & 0xfff7;
  bVar1 = person->model;
  if (bVar1 == 6) {
    poVar2 = object_by_id[target];
    uVar7 = (uint)(ushort)(poVar2->x - person->x);
    uVar6 = (uint)(ushort)(poVar2->y - person->y);
    if (0x7fff < uVar7) {
      uVar7 = uVar7 - 0x10000;
    }
    if (0x7fff < uVar6) {
      uVar6 = uVar6 - 0x10000;
    }
    uVar5 = calc_angle(uVar7,-uVar6);
    uVar5 = uVar5 & 0x7ff;
    if ((person->flags2 & 0x80) != 0) {
      person->turn_to_x = uVar5;
    }
    person->heading = uVar5;
    if ((person->flags2 & 0x8000) != 0) {
      uVar5 = uVar5 + 0x400 & 0x7ff;
    }
    person->angle = uVar5;
    cVar3 = firewarrior_can_shoot(person,poVar2,0);
    if (cVar3 != '\0') {
      if ((person->vehicle == 0) || (bVar4 = true, (person->flags4 & 0x2000000) == 0)) {
        bVar4 = false;
      }
      if (!bVar4) {
        stop_person_movement(person);
        set_planned_person_destination(person,&person->x);
      }
      goto LAB_00520449;
    }
    uVar7 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar6 = (int)uVar7 >> 0x1f;
    if ((0x237 < (int)((uVar7 ^ uVar6) - uVar6)) ||
       (uVar7 = (int)(short)person->goal_y - (int)(short)person->y, uVar6 = (int)uVar7 >> 0x1f,
       bVar4 = true, 0x237 < (int)((uVar7 ^ uVar6) - uVar6))) {
      bVar4 = false;
    }
    if (bVar4) {
      local_5 = 1;
      goto LAB_00520449;
    }
    if ((person->vehicle != 0) && ((person->flags4 & 0x2000000) == 0)) {
      local_5 = 1;
      goto LAB_00520449;
    }
  }
  start_walking(person);
LAB_00520449:
  if (bVar1 != 6) {
    order_target_position(order,local_4);
    leave_attack_vehicle(person,local_4,'\x01');
  }
  return local_5;
}
