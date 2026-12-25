#include "../original.h"

// 00497a30
/* WARNING: Removing unreachable block (ram,0x00497eb8) */
/* WARNING: Removing unreachable block (ram,0x00497ec2) */
/* WARNING: Type propagation algorithm not settling */
/* Order 10: dismantle a building */

undefined1 step_dismantle_order(T_person *person,byte *param_2)

{
  T_building *pbVar1;
  T_object *poVar2;
  char cVar3;
  bool bVar4;
  short sVar5;
  uint uVar6;
  uint uVar7;
  byte bVar8;
  T_object *poVar9;
  ushort uVar10;
  int iVar11;
  T_building *pbVar12;
  undefined2 local_e;
  struct __attribute__((packed)) { undefined8 local_c; uint local_4; } frame_c;

  bVar4 = false;
  person->flags4 = person->flags4 & 0xfffefff8;
  if (person->substate == 0) {
    person->work_target = 0;
    pbVar12 = (T_building *)object_by_id[*(ushort *)(param_2 + 6)];
    cVar3 = accepts_person_order(person,*param_2);
    if (((cVar3 == '\0') || (pbVar12->class != 2)) || (person->tribe != pbVar12->tribe)) {
      bVar4 = true;
    }
    else {
      person->work_target = *(ushort *)(param_2 + 6);
      building_outside_point(pbVar12,(short *)&frame_c.local_c);
      person->anchor_x = (ushort)frame_c.local_c;
      person->anchor_y = PART(frame_c.local_c,2,2);
      person->anchor_x = ((ushort)(uint)frame_c.local_c & 0xfe00) + 0x100;
      bVar8 = 1;
      person->anchor_y = (person->anchor_y & 0xfe00) + 0x100;
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      local_e = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
      uVar6 = (local_e & 0xfe) * 2 | local_e & 0xfe00;
      if ((((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) != 0) &&
          (((&game_state.cells[0].building)[uVar6 * 2] & 0x3ff) == *(ushort *)(param_2 + 6))) &&
         (person->cargo == 0)) {
        bVar8 = 2;
      }
      person->flags2 = person->flags2 | 0x40000000;
      person->substate = bVar8;
    }
  }
  if (!bVar4) {
    pbVar12 = (T_building *)0x0;
    if (((person->work_target != 0) &&
        (pbVar1 = (T_building *)object_by_id[person->work_target], (pbVar1->flags2 & 1) == 0)) &&
       (pbVar1->class != 0)) {
      pbVar12 = pbVar1;
    }
    if (pbVar12 != (T_building *)0x0) {
      switch(person->substate - 1) {
      case 0:
        uVar6 = person->flags4 & 0xfffefff8;
        person->flags4 = uVar6;
        person->flags4 = uVar6 | 4;
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          start_walking(person);
          building_outside_point(pbVar12,(short *)&frame_c.local_c);
          set_planned_person_destination(person,&frame_c.local_c);
        }
        if ((person->counter & 1) != 0) {
          return 0;
        }
        uVar6 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar7 = (int)uVar6 >> 0x1f;
        if ((0x6f < (int)((uVar6 ^ uVar7) - uVar7)) ||
           (uVar6 = (int)(short)person->goal_y - (int)(short)person->y, uVar7 = (int)uVar6 >> 0x1f,
           bVar4 = true, 0x6f < (int)((uVar6 ^ uVar7) - uVar7))) {
          bVar4 = false;
        }
        if (!bVar4) {
          return 0;
        }
        drop_carried_timber(person,'\0');
        person->substate = 2;
        person->flags2 = person->flags2 | 0x40000000;
        return 0;
      case 1:
        goto sw_00497b9e_caseD_1;
      case 2:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          start_work_pose(person);
          uVar7 = game_state.random * 0x24a1 + 0x24df;
          uVar6 = uVar7 >> 0xd;
          frame_c.local_4 = uVar6 | uVar7 * 0x80000;
          game_state.random = frame_c.local_4;
          person->timer = ((ushort)uVar6 & 0x1f) + 0x20;
        }
        sVar5 = person->timer + -1;
        person->timer = sVar5;
        if (0 < sVar5) {
          return 0;
        }
        bVar4 = true;
        poVar9 = (T_object *)0x0;
        if (((pbVar12->plan != 0) &&
            (poVar2 = object_by_id[pbVar12->plan], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar9 = poVar2;
        }
        if ((poVar9 != (T_object *)0x0) && (1 < *(ushort *)&poVar9->field_0x94)) {
          bVar4 = false;
        }
        poVar9 = (T_object *)0x0;
        if (bVar4) {
          bVar4 = false;
          if (person->cargo < (short)person_types[person->model].wood) {
            ensure_repair_plan(pbVar12);
            if (((pbVar12->plan != 0) &&
                (poVar2 = object_by_id[pbVar12->plan], (poVar2->flags2 & 1) == 0)) &&
               (poVar2->class != 0)) {
              poVar9 = poVar2;
            }
            if ((poVar9 != (T_object *)0x0) &&
               (timber_transfer((int)poVar9,(T_object *)person,
                                (int)(short)person_types[person->model].wood),
               *(short *)&poVar9->field_0x96 < 1)) {
              bVar4 = true;
              delete_object(poVar9);
              delete_object(pbVar12);
            }
          }
          bVar8 = (-!bVar4 & 0xfdU) + 4;
        }
        else {
          bVar8 = 2;
        }
        person->flags2 = person->flags2 | 0x40000000;
        person->substate = bVar8;
        return 0;
      case 3:
        uVar6 = person->flags4 & 0xfffefff8;
        person->flags4 = uVar6;
        person->flags4 = uVar6 | 4;
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          start_walking(person);
          building_outside_point(pbVar12,(short *)&frame_c.local_c);
          set_direct_person_destination(person,(uint *)&frame_c.local_c);
          uVar6 = (uint)(ushort)((ushort)frame_c.local_c - person->x);
          uVar7 = (uint)(ushort)(PART(frame_c.local_c,2,2) - person->y);
          if (0x7fff < uVar6) {
            uVar6 = uVar6 - 0x10000;
          }
          if (0x7fff < uVar7) {
            uVar7 = uVar7 - 0x10000;
          }
          uVar10 = calc_angle(uVar6,-uVar7);
          uVar10 = uVar10 & 0x7ff;
          if ((person->flags2 & 0x80) != 0) {
            person->turn_x = uVar10;
          }
          person->heading = uVar10;
          if ((person->flags2 & 0x8000) != 0) {
            uVar10 = uVar10 + 0x400 & 0x7ff;
          }
          person->angle = uVar10;
        }
        if ((person->counter & 1) != 0) {
          return 0;
        }
        cVar3 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
        if (cVar3 == '\0') {
          return 0;
        }
        return 1;
      case 4:
        uVar6 = person->flags4 & 0xfffefff8;
        person->flags4 = uVar6;
        person->flags4 = uVar6 | 4;
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          iVar11 = (int)pbVar12->inside;
          if (0 < iVar11) {
            do {
              leave_building_slot((T_object *)pbVar12,0);
              iVar11 = iVar11 + -1;
            } while (iVar11 != 0);
          }
          building_inside_point(pbVar12,(short *)&frame_c.local_c);
          uVar7 = game_state.random * 0x24a1 + 0x24df;
          uVar6 = uVar7 >> 0xd;
          game_state.random = uVar6 | uVar7 * 0x80000;
          uVar10 = (ushort)uVar6 & 0x7ff;
          PART(frame_c.local_c,4,4) = game_state.random;
          move_by_angle((T_position *)&frame_c.local_c,uVar10,
                        unit_type_array_building[pbVar12->model].site_radius);
          set_direct_person_destination(person,(uint *)&frame_c.local_c);
          start_walking(person);
          if ((person->flags2 & 0x80) != 0) {
            person->turn_x = uVar10;
          }
          person->heading = uVar10;
          if ((person->flags2 & 0x8000) != 0) {
            uVar10 = uVar10 + 0x400 & 0x7ff;
          }
          person->angle = uVar10;
        }
        if ((person->counter & 1) != 0) {
          return 0;
        }
        uVar6 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar7 = (int)uVar6 >> 0x1f;
        if ((0x6f < (int)((uVar6 ^ uVar7) - uVar7)) ||
           (uVar6 = (int)(short)person->goal_y - (int)(short)person->y, uVar7 = (int)uVar6 >> 0x1f,
           bVar4 = true, 0x6f < (int)((uVar6 ^ uVar7) - uVar7))) {
          bVar4 = false;
        }
        if (!bVar4) {
          return 0;
        }
        person->substate = 3;
        person->flags2 = person->flags2 | 0x40000000;
        return 0;
      default:
        return 0;
      }
    }
  }
  return 1;
sw_00497b9e_caseD_1:
  uVar6 = person->flags4 & 0xfffefff8;
  person->flags4 = uVar6;
  person->flags4 = uVar6 | 4;
  if ((person->flags2 & 0x40000000) != 0) {
    person->flags2 = person->flags2 & 0xbfffffff;
    start_walking(person);
    building_inside_point(pbVar12,(short *)&frame_c.local_c);
    set_direct_person_destination(person,(uint *)&frame_c.local_c);
  }
  if ((person->counter & 1) != 0) {
    return 0;
  }
  uVar6 = (int)(short)person->goal_x - (int)(short)person->x;
  uVar7 = (int)uVar6 >> 0x1f;
  if ((0x237 < (int)((uVar6 ^ uVar7) - uVar7)) ||
     (uVar6 = (int)(short)person->goal_y - (int)(short)person->y, uVar7 = (int)uVar6 >> 0x1f,
     bVar4 = true, 0x237 < (int)((uVar6 ^ uVar7) - uVar7))) {
    bVar4 = false;
  }
  if (!bVar4) {
    return 0;
  }
  person->substate = 5;
  person->flags2 = person->flags2 | 0x40000000;
  return 0;
}
