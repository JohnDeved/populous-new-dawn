#include "../original.h"

// 00497690
/* WARNING: Removing unreachable block (ram,0x0049796f) */
/* WARNING: Removing unreachable block (ram,0x00497979) */
/* Builder task 9: walk off the site, through the door if a building stands there, and wait. */

uint step_builder_leave_site(T_person *person)

{
  ulonglong uVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_10;
  undefined2 local_e;
  short local_4;
  short local_2;

  if ((person->flags2 & 0x40000000) != 0) {
    person->flags2 = person->flags2 & 0xbfffffff;
    local_e = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    if ((*(byte *)((int)&game_state.cells[0].flags +
                  ((local_e & 0xfe) * 2 | local_e & 0xfe00) * 4 + 1) & 2) == 0) {
      person->animation_mode = 0x13;
    }
    else {
      person->animation_mode = 3;
    }
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
  }
  uVar3 = person->animation_mode - 2;
  switch(person->animation_mode) {
  case 2:
    uVar3 = approach_building_site(person,0x38);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 0x12;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 3:
    uVar3 = approach_plan_inside(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 4;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 4:
    if ((person->assignment & 0x10) != 0) {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      game_state.random = uVar3 | uVar4 * 0x80000;
      person->timer = ((ushort)uVar3 & 7) + 1;
    }
    uVar3 = step_person_wait(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 2;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 5:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 6;
    }
    uVar3 = step_person_wait_still(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 6;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 6:
    uVar3 = stand_at_site(person);
    if ((person->counter & 0x1f) == 0) {
      local_10 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      uVar4 = (local_10 & 0xfe) * 2;
      uVar3 = uVar4 | local_10 & 0xfe00;
      if (((&game_state.cells[0].building)[uVar3 * 2] & 0x3ff) != 0) {
        person->animation_mode = 2;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        return uVar4 & 0xffffff00 | local_10 & 0xfe00;
      }
    }
    break;
  case 0x12:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 5;
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      uVar1 = (ulonglong)game_state.random;
      uVar2 = person->heading;
      release_route((T_object *)person);
      person->turn_x = (uVar2 + (short)(uVar1 % 0x31c)) - 0x18e & 0x7ff;
      uVar3 = person->flags2;
      person->flags2 = uVar3 | 0x80;
      person->flags2 = uVar3 | 0x1080;
    }
    uVar3 = step_timed_walk(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 0x15;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 0x13:
    uVar3 = walk_off_site(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 0x15;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar3 & 0xffffff00;
    }
    break;
  case 0x15:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 1;
      building_plan_inside_point((T_building_plan *)object_by_id[person->work_target],&local_4);
      uVar3 = (uint)(ushort)(local_4 - person->x);
      uVar4 = (uint)(ushort)(local_2 - person->y);
      if (0x7fff < uVar3) {
        uVar3 = uVar3 - 0x10000;
      }
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      uVar2 = calc_angle(uVar3,-uVar4);
      uVar2 = uVar2 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar2;
      }
      person->heading = uVar2;
      if ((person->flags2 & 0x8000) != 0) {
        uVar2 = uVar2 + 0x400 & 0x7ff;
      }
      person->angle = uVar2;
    }
    uVar3 = step_person_wait_still(person);
    if ((char)uVar3 != '\0') {
      person->animation_mode = 5;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
  }
  return uVar3 & 0xffffff00;
}
