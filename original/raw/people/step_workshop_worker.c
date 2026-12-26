#include "../original.h"

// 004da5b0
/* Work in a vehicle workshop: move around the vehicle, hammer, or fetch wood. */

undefined1 step_workshop_worker(T_person *person)

{
  byte *pbVar1;
  T_building *pbVar2;
  bool bVar3;
  byte bVar4;
  char cVar5;
  short sVar6;
  ushort uVar7;
  uint uVar8;
  uint uVar9;
  T_building *building;
  undefined1 local_d;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; uint local_4; } frame_c;

  building = (T_building *)0x0;
  local_d = 0;
  if (((person->work_target != 0) &&
      (pbVar2 = (T_building *)object_by_id[person->work_target], (pbVar2->flags2 & 1) == 0)) &&
     (pbVar2->class != 0)) {
    building = pbVar2;
  }
  if (building == (T_building *)0x0) {
    local_d = 1;
  }
  else if (person->order_aux == 0) {
    if ((person->assignment & 0x100) != 0) {
      person->animation_mode = 0x2f;
      uVar7 = person->assignment & 0xfeff;
      person->assignment = uVar7;
      person->timer = 0;
      person->assignment = uVar7 | 0x10;
      uVar8 = person->flags4 & 0xfffefff8;
      person->flags4 = uVar8;
      person->flags4 = uVar8 | 2;
    }
    sVar6 = workshop_platform_height((T_object *)building);
    person->support_height = sVar6;
    switch(person->animation_mode) {
    case 0x1f:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        draw_walk_speed(person);
        set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
        building_inside_point(building,(short *)&frame_c.local_c);
        set_direct_person_destination(person,(uint *)&frame_c.local_c);
      }
      if ((person->counter & 1) == 0) {
        uVar8 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar9 = (int)uVar8 >> 0x1f;
        if ((0x6f < (int)((uVar8 ^ uVar9) - uVar9)) ||
           (uVar8 = (int)(short)person->goal_y - (int)(short)person->y, uVar9 = (int)uVar8 >> 0x1f,
           bVar3 = true, 0x6f < (int)((uVar8 ^ uVar9) - uVar9))) {
          bVar3 = false;
        }
        if (bVar3) {
          person->order_aux = 1;
          pbVar1 = (byte *)((int)&person->assignment + 1);
          *pbVar1 = *pbVar1 | 1;
          return 0;
        }
      }
      break;
    case 0x2f:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        draw_walk_speed(person);
        set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
        workshop_vehicle_point(building,&frame_c.local_c.x);
        set_direct_person_destination(person,(uint *)&frame_c.local_c);
      }
      if (((person->counter & 1) == 0) &&
         (cVar5 = points_within_box(&person->x,0x38,&person->goal_x,0x200), cVar5 != '\0')) {
        person->animation_mode = 0x30;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        return 0;
      }
      break;
    case 0x30:
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        workshop_vehicle_point(building,&frame_c.local_c.x);
        uVar9 = game_state.random * 0x24a1 + 0x24df;
        uVar8 = uVar9 >> 0xd;
        game_state.random = uVar8 | uVar9 * 0x80000;
        uVar7 = (ushort)uVar8 & 0x7ff;
        frame_c.local_4 = game_state.random;
        move_by_angle(&frame_c.local_c,uVar7,unit_type_array_building[building->model].workshop_radius);
        set_direct_person_destination(person,(uint *)&frame_c.local_c);
        if ((person->flags2 & 0x80) != 0) {
          person->turn_x = uVar7;
        }
        person->heading = uVar7;
        if ((person->flags2 & 0x8000) != 0) {
          uVar7 = uVar7 + 0x400 & 0x7ff;
        }
        person->angle = uVar7;
      }
      if (((person->counter & 1) == 0) &&
         (cVar5 = points_within_box(&person->x,0x38,&person->goal_x,0x38), cVar5 != '\0')) {
        person->animation_mode = 0x31;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        return 0;
      }
      break;
    case 0x31:
      if ((person->assignment & 0x10) != 0) {
        person->speed = 0;
        sVar6 = 6;
        person->assignment = person->assignment & 0xffef;
        if (((person->flags2 & 0x80000) != 0) && (sVar6 = 0xc, (person->flags4 & 0x400) == 0)) {
          sVar6 = 2;
          person->flags2 = person->flags2 & 0xffff7fff;
        }
        set_person_animation(person,person_animation_rows[(uint)person->model + sVar6 * 9]);
        uVar9 = game_state.random * 0x24a1 + 0x24df;
        uVar8 = uVar9 >> 0xd;
        game_state.random = uVar8 | uVar9 * 0x80000;
        person->order_phase = ((byte)uVar8 & 0x1f) + 0x10;
      }
      person->timer = person->timer + 1;
      bVar4 = person->order_phase - 1;
      person->order_phase = bVar4;
      if (bVar4 == 0) {
        person->animation_mode = 0x2f;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        return 0;
      }
    }
  }
  else {
    if (person->order_aux != 1) {
      return 0;
    }
    if ((person->assignment & 0x100) != 0) {
      person->support_height = 0;
      person->animation_mode = 2;
      person->flags4 = person->flags4 & 0xfffefff8;
      uVar7 = person->assignment & 0xfeff;
      person->assignment = uVar7;
      person->assignment = uVar7 | 0x10;
    }
    cVar5 = step_builder_fetch_wood(person);
    if (cVar5 != '\0') {
      person->order_aux = 0;
      pbVar1 = (byte *)((int)&person->assignment + 1);
      *pbVar1 = *pbVar1 | 1;
      return 0;
    }
  }
  return local_d;
}
