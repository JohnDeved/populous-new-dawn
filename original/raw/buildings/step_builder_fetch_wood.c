#include "../original.h"

// 00496750
/* WARNING: Removing unreachable block (ram,0x00496f27) */
/* WARNING: Removing unreachable block (ram,0x00496e17) */
/* WARNING: Removing unreachable block (ram,0x00496e21) */
/* WARNING: Removing unreachable block (ram,0x004968e3) */
/* WARNING: Removing unreachable block (ram,0x00496f31) */
/* WARNING: Removing unreachable block (ram,0x004968ed) */
/* Builder task 7: find wood, fetch it and hand it over at the site. */

undefined1 step_builder_fetch_wood(T_person *person)

{
  byte *pbVar1;
  short *psVar2;
  T_object *poVar3;
  bool bVar4;
  char cVar5;
  ushort uVar6;
  int iVar7;
  uint uVar8;
  byte bVar9;
  T_building *building;
  T_object *poVar10;
  uint uVar11;
  bool bVar12;
  undefined2 local_1a;
  undefined2 uStack_14;
  undefined2 local_12;
  uint local_10;
  uint local_c;
  ushort *local_8;
  T_object *local_4;

  bVar9 = 0;
  local_8 = &person->order_cell;
  building = (T_building *)object_by_id[person->work_target];
  pbVar1 = &building->class;
  bVar12 = *pbVar1 == 2;
  if (((person->flags2 & 0x40000000) != 0) || ((person->assignment & 0x10) != 0)) {
    if (*pbVar1 == 9) {
      building_plan_outside_point();
    }
    else {
      building_outside_point(building,&uStack_14);
    }
    refresh_timber_search
              (&building->wood_search,
               CONCAT11((char)((ushort)local_12 >> 8),(char)((ushort)uStack_14 >> 8)) & 0xfefe,
               building->angle,person);
  }
  if ((person->flags2 & 0x40000000) != 0) {
    person->animation_mode = 2;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->flags2 = person->flags2 & 0xbfffffff;
  }
  switch(person->animation_mode) {
  case 1:
    if (bVar12) {
      cVar5 = approach_building_door(person,0x38);
      if (cVar5 == '\0') {
        return 0;
      }
      person->animation_mode = 3;
    }
    else {
      cVar5 = approach_building_site(person,0x38);
      if (cVar5 == '\0') {
        return 0;
      }
      person->animation_mode = 3;
    }
    break;
  case 2:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (*pbVar1 == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,&uStack_14);
      }
      if ((bVar12) || (building->smoke != 0)) {
        start_walking(person);
        set_planned_person_destination(person,&uStack_14);
        uVar11 = (uint)(ushort)(uStack_14 - person->x);
        uVar8 = (uint)(ushort)(local_12 - person->y);
        if (0x7fff < uVar11) {
          uVar11 = uVar11 - 0x10000;
        }
        if (0x7fff < uVar8) {
          uVar8 = uVar8 - 0x10000;
        }
        uVar6 = calc_angle(uVar11,-uVar8);
        uVar6 = uVar6 & 0x7ff;
        if ((person->flags2 & 0x80) != 0) {
          person->turn_x = uVar6;
        }
        person->heading = uVar6;
        if ((person->flags2 & 0x8000) != 0) {
          uVar6 = uVar6 + 0x400 & 0x7ff;
        }
        person->angle = uVar6;
      }
      else {
        bVar9 = 0x11;
      }
    }
    if ((person->counter & 1) == 0) {
      if (bVar9 == 0) {
        cVar5 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
        if (cVar5 != '\0') {
          bVar9 = 0x16;
        }
        goto LAB_00496962;
      }
    }
    else {
LAB_00496962:
      if (bVar9 == 0) {
        return 0;
      }
    }
    person->animation_mode = bVar9;
    break;
  case 3:
    if (bVar12) {
      cVar5 = approach_building_inside(person);
      if (cVar5 == '\0') {
        return 0;
      }
      person->animation_mode = 5;
    }
    else {
      cVar5 = approach_plan_inside(person);
      if (cVar5 == '\0') {
        return 0;
      }
      person->animation_mode = 5;
    }
    break;
  case 4:
    poVar10 = (T_object *)0x0;
    if (((person->target != 0) && (poVar3 = object_by_id[person->target], (poVar3->flags2 & 1) == 0)
        ) && (poVar3->class != 0)) {
      poVar10 = poVar3;
    }
    if (poVar10 == (T_object *)0x0) {
      bVar9 = 2;
    }
    else {
      if ((person->assignment & 0x10) != 0) {
        person->assignment = person->assignment & 0xffef;
        if ((poVar10->class != 5) ||
           (bVar4 = true, (unit_type_array_scenery[poVar10->model].flags & 0x10) == 0)) {
          bVar4 = false;
        }
        if (bVar4) {
          start_work_pose(person);
          play_sound(person,1,0x10);
          person->timer = (ushort)(byte)person_types[person->model].field_0x1d;
        }
        else {
          person->timer = 3;
          stop_person_movement(person);
        }
      }
      cVar5 = step_person_wait(person);
      if (cVar5 != '\0') {
        timber_transfer((int)poVar10,(T_object *)person,(int)(short)person_types[person->model].wood);
        bVar9 = 1;
        refresh_person_animation(person);
        if (!bVar12) {
          building = (T_building *)object_by_id[local_8[3]];
          bVar9 = (-(building->smoke == 0) & 2U) + 1;
        }
        if (bVar9 == 1) {
          if (building->class == 9) {
            building_plan_outside_point();
          }
          else {
            building_outside_point(building,&uStack_14);
          }
          uVar11 = (int)uStack_14 - (int)(short)person->x;
          uVar8 = (int)uVar11 >> 0x1f;
          if (((int)((uVar11 ^ uVar8) - uVar8) < 0xf8) &&
             (uVar11 = (int)local_12 - (int)(short)person->y, uVar8 = (int)uVar11 >> 0x1f,
             (int)((uVar11 ^ uVar8) - uVar8) < 0xf8)) {
            bVar9 = 3;
          }
        }
      }
    }
    if (bVar9 == 0) {
      return 0;
    }
    person->animation_mode = bVar9;
    break;
  case 5:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 8;
    }
    cVar5 = step_person_wait(person);
    if (cVar5 == '\0') {
      return 0;
    }
    timber_transfer((int)person,object_by_id[local_8[3]],(int)person->cargo);
    return 2;
  default:
    goto sw_0049681f_caseD_6;
  case 0x11:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      stop_person_movement(person);
      person->timer = 8;
    }
    if (person->cargo == 0) {
      if ((person->counter & 7) == 0) {
        if (*pbVar1 == 9) {
          building_plan_outside_point();
        }
        else {
          building_outside_point(building,&uStack_14);
        }
        refresh_timber_search
                  (&building->wood_search,CONCAT11(PART(local_12,1,1),PART(uStack_14,1,1)) & 0xfefe,
                   building->angle,person);
        cVar5 = query_timber_search((int)building->wood_search,&local_4,person,1,0);
        if (cVar5 == '\0') {
          bVar9 = 0x18;
          person->target = local_4->id;
          building->flags3 = building->flags3 & 0xffffefff;
        }
        else {
          if ((person->counter & 7) == 0) {
            uVar11 = game_state.random * 0x24a1 + 0x24df;
            game_state.random = uVar11 >> 0xd | uVar11 * 0x80000;
            local_c = game_state.random;
            release_route((T_object *)person);
            uVar11 = person->flags2;
            person->flags2 = uVar11 | 0x80;
            person->flags2 = uVar11 | 0x1080;
            person->turn_x = (ushort)local_c & 0x7ff;
          }
          cVar5 = step_person_wait(person);
          if (cVar5 != '\0') {
            bVar9 = 0x1b;
          }
          building->flags3 = building->flags3 | 0x1000;
        }
      }
    }
    else {
      bVar9 = 5;
    }
    if (bVar9 == 0) {
      return 0;
    }
    person->animation_mode = bVar9;
    break;
  case 0x16:
    if ((person->assignment & 0x10) != 0) {
      if (*pbVar1 == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,&uStack_14);
      }
      local_1a = CONCAT11(PART(local_12,1,1),PART(uStack_14,1,1));
      iVar7 = first_timber_in_cell
                        (((local_1a & 0xfe) * 2 | local_1a & 0xfe00) * 4 + 0x8a03e4,
                         CONCAT31((int3)((local_1a & 0xfe00) >> 8),person->tribe));
      if (iVar7 != 0) {
        uVar6 = *(ushort *)(iVar7 + 0x24);
        bVar9 = 0x18;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->target = uVar6;
        person->animation_mode = 0x18;
      }
    }
    if (bVar9 != 0) {
      return 0;
    }
    cVar5 = leave_door(person);
    goto joined_r0x00496eb9;
  case 0x18:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x400;
      approach_timber(person);
      if ((person->flags4 & 0x10000000) == 0) {
        reserve_timber(object_by_id[(short)person->target]);
      }
      else {
        person->animation_mode = 0x1b;
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        person->flags4 = person->flags4 & 0xefffffff;
      }
    }
    psVar2 = &person->timer;
    *psVar2 = *psVar2 + -1;
    if (*psVar2 == 0) {
LAB_00496da3:
      bVar9 = 0x32;
    }
    else {
      cVar5 = approach_timber(person);
      if (cVar5 == '\x01') {
        bVar9 = 4;
      }
      else if (cVar5 == '\x02') goto LAB_00496da3;
    }
    if (bVar9 == 0) {
      return 0;
    }
    person->animation_mode = bVar9;
    break;
  case 0x1b:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x10;
      if (*pbVar1 == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,&uStack_14);
      }
      iVar7 = calc_distance_toroidal((short *)&person->x,&uStack_14);
      if (iVar7 < 0x401) {
        uVar11 = game_state.random * 0x24a1 + 0x24df;
        uVar11 = uVar11 >> 0xd | uVar11 * 0x80000;
        game_state.random = uVar11;
        local_10 = uVar11;
      }
      else {
        uVar11 = (uint)(ushort)(uStack_14 - person->x);
        uVar8 = (uint)(ushort)(local_12 - person->y);
        if (0x7fff < uVar11) {
          uVar11 = uVar11 - 0x10000;
        }
        if (0x7fff < uVar8) {
          uVar8 = uVar8 - 0x10000;
        }
        uVar6 = calc_angle(uVar11,-uVar8);
        uVar11 = (uint)uVar6;
      }
      release_route((T_object *)person);
      person->turn_x = (ushort)uVar11 & 0x7ff;
      uVar11 = person->flags2;
      person->flags2 = uVar11 | 0x80;
      person->flags2 = uVar11 | 0x1080;
    }
    cVar5 = walk_to_goal_timed(person);
joined_r0x00496eb9:
    if (cVar5 == '\0') {
      return 0;
    }
LAB_00496fb4:
    person->animation_mode = 0x11;
    break;
  case 0x32:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (*pbVar1 == 9) {
        building_plan_outside_point();
      }
      else {
        building_outside_point(building,&uStack_14);
      }
      start_walking(person);
      set_planned_person_destination(person,&uStack_14);
      uVar11 = (uint)(ushort)(uStack_14 - person->x);
      uVar8 = (uint)(ushort)(local_12 - person->y);
      if (0x7fff < uVar11) {
        uVar11 = uVar11 - 0x10000;
      }
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      uVar6 = calc_angle(uVar11,-uVar8);
      uVar6 = uVar6 & 0x7ff;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar6;
      }
      person->heading = uVar6;
      if ((person->flags2 & 0x8000) != 0) {
        uVar6 = uVar6 + 0x400 & 0x7ff;
      }
      person->angle = uVar6;
    }
    if ((person->counter & 3) != 0) {
      return 0;
    }
    uVar11 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar8 = (int)uVar11 >> 0x1f;
    if (0x437 < (int)((uVar11 ^ uVar8) - uVar8)) {
      return 0;
    }
    uVar11 = (int)(short)person->goal_y - (int)(short)person->y;
    uVar8 = (int)uVar11 >> 0x1f;
    if (0x437 < (int)((uVar11 ^ uVar8) - uVar8)) {
      return 0;
    }
    goto LAB_00496fb4;
  }
  *(byte *)&person->assignment = (byte)person->assignment | 0x10;
sw_0049681f_caseD_6:
  return 0;
}
