#include "../original.h"

// 00495520
/* Order 6: walk to a site and hand out building tasks */

char step_building_order(T_person *person,byte *param_2)

{
  T_building *pbVar1;
  T_object *poVar2;
  char cVar3;
  ushort uVar4;
  int iVar5;
  undefined4 uVar6;
  uint uVar7;
  T_building *plan;
  T_object *poVar8;
  char local_d;
  uint local_c;
  uint local_8;
  uint local_4;

  local_d = '\0';
  if (person->substate == 0) {
    cVar3 = accepts_person_order(person,*param_2);
    if (cVar3 == '\0') {
      local_d = '\x01';
    }
    else {
      person->order_phase = 0;
      person->work_target = 0;
      pbVar1 = (T_building *)object_by_id[*(ushort *)(param_2 + 6)];
      plan = pbVar1;
      if ((pbVar1->class == 2) && (uVar4 = pbVar1->plan, plan = (T_building *)0x0, uVar4 != 0)) {
        plan = (T_building *)object_by_id[(short)uVar4];
        *(ushort *)(param_2 + 6) = uVar4;
      }
      if (((plan != (T_building *)0x0) && (local_8 = (uint)plan->id, person->tribe == plan->tribe)) &&
         (cVar3 = assign_builder(person,(T_building_plan *)plan), cVar3 != '\0')) {
        person->work_target = (ushort)local_8;
        building_plan_outside_point(plan,&local_c);
        set_person_anchor(person,(ushort *)&local_c);
      }
      if ((person->work_target == 0) && (uVar4 = allocate_person_order(), uVar4 != 0)) {
        cVar3 = find_free_order_slot(person);
        local_8 = (uint)cVar3;
        if (-1 < (int)local_8) {
          if (pbVar1->class == 9) {
            building_plan_outside_point();
          }
          else {
            building_outside_point(pbVar1,(short *)&local_4);
          }
          fill_order(uVar4,3,&local_4,0);
          attach_person_order(person,uVar4,(char)local_8);
        }
      }
      person->substate = 1;
      person->flags2 = person->flags2 | 0x40000000;
    }
  }
  uVar4 = person->work_target;
  poVar8 = (T_object *)0x0;
  if (((uVar4 != 0) && (poVar2 = object_by_id[uVar4], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar8 = poVar2;
  }
  if (poVar8 == (T_object *)0x0) {
    local_d = '\x01';
  }
  if (local_d != '\0') {
    return local_d;
  }
  uVar7 = person->flags2 & 0x40000000;
  if (uVar7 != 0) {
    person->flags4 = person->flags4 & 0xfffefff8;
  }
  switch(person->substate) {
  case 1:
    PART(local_4,0,1) = 0;
    if (uVar7 != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      pbVar1 = (T_building *)object_by_id[uVar4];
      point_beyond_door(pbVar1,(ushort *)&local_c);
      local_8 = local_c;
      move_point_out_of_building(person,&local_8);
      set_person_anchor(person,(ushort *)&local_8);
      if (person->cargo == 0) {
        if (pbVar1->smoke == 0) {
          site_waiting_point(pbVar1,&local_c);
        }
        else {
          poVar2 = object_by_id[(short)pbVar1->smoke];
          if ((unit_type_array_building[poVar2->model].flags & 0x100) == 0) {
LAB_00495779:
            building_plan_outside_point(pbVar1,&local_c);
          }
          else {
            iVar5 = cell_at_point(&person->x);
            if ((*(ushort *)(iVar5 + 8) & 0x3ff) != poVar2->id) goto LAB_00495779;
            building_plan_inside_point((T_building_plan *)pbVar1,(short *)&local_c);
            cancel_obstacle_steering((T_object *)person);
          }
          uVar7 = person->flags4 & 0xfffefff8;
          person->flags4 = uVar7;
          person->flags4 = uVar7 | 1;
        }
      }
      else {
        building_plan_outside_point(pbVar1,&local_c);
      }
      set_planned_person_destination(person,&local_c);
      uVar6 = direction_between(&person->x,&local_c);
      set_heading_now(person,uVar6);
      set_order_phase(person,0xf);
      cVar3 = points_within_box(&person->x,0x70,&local_c,0x600);
      if (cVar3 == '\0') {
        *(byte *)&person->assignment = (byte)person->assignment | 8;
      }
    }
    if ((person->animation_mode == 0xf) && (cVar3 = walk_to_goal(person), cVar3 != '\0')) {
      drop_carried_timber(person,'\0');
      PART(local_4,0,1) = 2;
    }
    break;
  case 2:
    PART(local_4,0,1) = step_builder_hammer(person);
    break;
  case 3:
    PART(local_4,0,1) = step_builder_clear_scenery(person);
    break;
  case 4:
    PART(local_4,0,1) = step_builder_clear_people(person);
    break;
  case 5:
    PART(local_4,0,1) = 2;
    break;
  case 6:
    PART(local_4,0,1) = 2;
    break;
  case 7:
    PART(local_4,0,1) = step_builder_fetch_wood(person);
    break;
  case 8:
    PART(local_4,0,1) = step_builder_level_ground(person);
    break;
  case 9:
    PART(local_4,0,1) = step_builder_leave_site(person);
    break;
  default:
    PART(local_4,0,1) = (byte)local_8;
  }
  if ((byte)local_4 != 0) {
    person->assignment = person->assignment & 0xfff7;
    poVar8->field_0x9c = poVar8->field_0x9c | 1;
    person->substate = (byte)local_4;
    person->flags2 = person->flags2 | 0x40000000;
  }
  return '\0';
}
