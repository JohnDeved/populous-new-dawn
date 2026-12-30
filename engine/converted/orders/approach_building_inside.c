#include "../original.h"

// 00439030
/* WARNING: Removing unreachable block (ram,0x004390f4) */
/* WARNING: Removing unreachable block (ram,0x004390fe) */
/* Walk to the inside point of the work target building, own or enemy; true on arrival */

undefined1 approach_building_inside(T_person *person)

{
  T_building *object;
  bool bVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;
  undefined1 uVar5;
  struct __attribute__((packed)) { undefined4 local_8; short local_4; short local_2; } frame_8;

  uVar5 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    uVar3 = person->flags4 & 0xfffefff8;
    person->flags4 = uVar3;
    person->flags4 = uVar3 | 4;
    object = (T_building *)object_by_id[person->work_target];
    building_inside_point(object,(short *)&frame_8.local_8);
    building_outside_point(object,&frame_8.local_4);
    uVar3 = (int)frame_8.local_4 - (int)(short)person->x;
    uVar4 = (int)uVar3 >> 0x1f;
    if (((int)((uVar3 ^ uVar4) - uVar4) < 0x138) &&
       (uVar3 = (int)frame_8.local_2 - (int)(short)person->y, uVar4 = (int)uVar3 >> 0x1f,
       (int)((uVar3 ^ uVar4) - uVar4) < 0x138)) {
      set_direct_person_destination(person,&frame_8.local_8);
    }
    else {
      set_planned_person_destination(person,&frame_8.local_8);
    }
    uVar3 = (uint)(ushort)((short)frame_8.local_8 - person->x);
    uVar4 = (uint)(ushort)(PART(frame_8.local_8,2,2) - person->y);
    if (0x7fff < uVar3) {
      uVar3 = uVar3 - 0x10000;
    }
    if (0x7fff < uVar4) {
      uVar4 = uVar4 - 0x10000;
    }
    uVar2 = calc_angle(uVar3,-uVar4);
    uVar2 = uVar2 & 0x7ff;
    if ((person->flags2 & 0x80) != 0) {
      person->turn_to_x = uVar2;
    }
    person->heading = uVar2;
    if ((person->flags2 & 0x8000) != 0) {
      uVar2 = uVar2 + 0x400 & 0x7ff;
    }
    person->angle = uVar2;
    start_walking(person);
  }
  if ((person->counter & 1) == 0) {
    uVar3 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar4 = (int)uVar3 >> 0x1f;
    if ((0x6f < (int)((uVar3 ^ uVar4) - uVar4)) ||
       (uVar3 = (int)(short)person->goal_y - (int)(short)person->y, uVar4 = (int)uVar3 >> 0x1f,
       bVar1 = true, 0x6f < (int)((uVar3 ^ uVar4) - uVar4))) {
      bVar1 = false;
    }
    if (bVar1) {
      uVar5 = 1;
    }
  }
  return uVar5;
}
