#include "../original.h"

// 004958f0
/* WARNING: Removing unreachable block (ram,0x00495c73) */
/* WARNING: Removing unreachable block (ram,0x00495a64) */
/* WARNING: Removing unreachable block (ram,0x00495a6e) */
/* WARNING: Removing unreachable block (ram,0x00495c7d) */
/* Builder task 2: wait at the site, or walk to random spots and hammer. */

byte step_builder_hammer(T_person *person)

{
  char cVar1;
  T_building_plan *plan;
  byte bVar2;
  ushort uVar3;
  uint uVar4;
  uint uVar5;
  undefined2 local_12;
  struct __attribute__((packed)) { undefined8 local_10; uint local_8; uint local_4; } frame_10;

  if ((person->flags2 & 0x40000000) != 0) {
    person->flags2 = person->flags2 & 0xbfffffff;
    local_12 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    person->order_phase = 1;
    cVar1 = (char)(&game_state.cells[0].building)[((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2];
    if ((object_by_id[person->work_target]->field_0x92 == '\0') || (bVar2 = 0x36, cVar1 != '\0')) {
      bVar2 = 0x17;
    }
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->animation_mode = bVar2;
    if (cVar1 != '\0') {
      uVar4 = person->flags4 & 0xfffefff8;
      person->flags4 = uVar4;
      person->flags4 = uVar4 | 1;
    }
  }
  uVar4 = person->animation_mode - 1;
  switch(person->animation_mode) {
  case 1:
    person->order_phase = 0;
    uVar4 = approach_building_site(person,0x38);
    if ((char)uVar4 != '\0') {
      person->animation_mode = 3;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar4 & 0xffffff00;
    }
    break;
  case 3:
    person->order_phase = 0;
    uVar4 = approach_plan_inside(person);
    if ((char)uVar4 != '\0') {
      person->animation_mode = 0x17;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar4 & 0xffffff00;
    }
    break;
  case 4:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (((T_building_plan *)object_by_id[person->work_target])->building == 0) {
        stop_person_movement(person);
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar4 = uVar5 >> 0xd;
        frame_10.local_8 = uVar4 | uVar5 * 0x80000;
        game_state.random = frame_10.local_8;
        person->timer = ((ushort)uVar4 & 7) + 8;
        face_tribe_camera(person);
      }
      else {
        building_plan_inside_point
                  ((T_building_plan *)object_by_id[person->work_target],(short *)&frame_10.local_10);
        uVar4 = (uint)(ushort)((ushort)frame_10.local_10 - person->x);
        uVar5 = (uint)(ushort)(PART(frame_10.local_10,2,2) - person->y);
        if (0x7fff < uVar4) {
          uVar4 = uVar4 - 0x10000;
        }
        if (0x7fff < uVar5) {
          uVar5 = uVar5 - 0x10000;
        }
        uVar3 = calc_angle(uVar4,-uVar5);
        if ((person->flags2 & 0x80) != 0) {
          person->turn_x = uVar3 & 0xff;
        }
        uVar3 = uVar3 & 0xff;
        person->heading = uVar3;
        if ((person->flags2 & 0x8000) != 0) {
          uVar3 = uVar3 + 0x400;
        }
        person->angle = uVar3;
        start_work_pose(person);
        play_sound(person,0x14,0x10);
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar4 = uVar5 >> 0xd;
        frame_10.local_4 = uVar4 | uVar5 * 0x80000;
        game_state.random = frame_10.local_4;
        person->timer = ((ushort)uVar4 & 0xf) + 0x10;
      }
    }
    if (person->order_phase != 0) {
      person->order_phase = person->order_phase - 1;
    }
    uVar4 = step_person_wait_still(person);
    if ((char)uVar4 != '\0') {
      person->order_phase = 0;
      person->animation_mode = 0x17;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar4 & 0xffffff00;
    }
    break;
  case 0x17:
    person->order_phase = 0;
    if ((person->assignment & 0x10) != 0) {
      plan = (T_building_plan *)object_by_id[person->work_target];
      building_plan_inside_point(plan,(short *)&frame_10.local_10);
      uVar5 = game_state.random * 0x24a1 + 0x24df;
      uVar4 = uVar5 >> 0xd;
      game_state.random = uVar4 | uVar5 * 0x80000;
      uVar3 = unit_type_array_building[plan->building_model].site_radius;
      if (plan->building == 0) {
        uVar3 = (ushort)((int)(uint)uVar3 >> 1);
      }
      PART(frame_10.local_10,4,4) = game_state.random;
      move_by_angle((T_position *)&frame_10.local_10,(ushort)uVar4 & 0x7ff,uVar3);
      set_direct_person_destination(person,(uint *)&frame_10.local_10);
      uVar4 = (uint)(ushort)((ushort)frame_10.local_10 - person->x);
      uVar5 = (uint)(ushort)(PART(frame_10.local_10,2,2) - person->y);
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      if (0x7fff < uVar5) {
        uVar5 = uVar5 - 0x10000;
      }
      uVar3 = calc_angle(uVar4,-uVar5);
      uVar3 = uVar3 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar3;
      }
      person->heading = uVar3;
      if ((person->flags2 & 0x8000) != 0) {
        uVar3 = uVar3 + 0x400 & 0x7ff;
      }
      person->angle = uVar3;
    }
    uVar4 = walk_to_goal(person);
    if ((char)uVar4 != '\0') {
      person->animation_mode = 4;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      return uVar4 & 0xffffff00;
    }
    break;
  case 0x36:
    uVar4 = approach_building_site(person,0x400);
    if ((char)uVar4 != '\0') {
      person->animation_mode = 1;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    }
  }
  return uVar4 & 0xffffff00;
}
