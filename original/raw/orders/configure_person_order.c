#include "../original.h"

// 00432df0
/* Set flags, helper object, target and destination for the current order, by command */

void configure_person_order(T_person *person)

{
  ushort *puVar1;
  sbyte sVar2;
  T_vehicle *pvVar3;
  bool bVar4;
  undefined4 uVar5;
  char cVar6;
  ushort uVar7;
  uint uVar8;
  uint uVar9;
  int iVar10;
  T_building *pbVar11;
  T_object *poVar12;
  T_object *poVar13;
  T_vehicle *vehicle;
  uint *puVar14;
  T_order *poVar15;
  undefined4 local_10;
  undefined4 local_c;
  T_position local_8;

  uVar7 = person->assignment;
  person->flags2 = person->flags2 | 0x200;
  person->assignment = uVar7 & 0xfdff;
  poVar15 = (T_order *)0x0;
  person->assignment = uVar7 & 0xfdbf;
  cancel_obstacle_steering((T_object *)person);
  uVar8 = (uint)person->immediate_order;
  if ((uVar8 != 0) || (uVar8 = (uint)person->orders[person->order_cursor], uVar8 != 0)) {
    poVar15 = game_state.orders + uVar8;
  }
  if ((poVar15 == (T_order *)0x0) || ((poVar15->flags & 1) != 0)) goto LAB_00433396;
  uVar8 = order_types[poVar15->command].flags;
  if ((uVar8 & 0x1000) == 0) {
    person->flags2 = person->flags2 | 0x2000000;
  }
  else {
    person->flags2 = person->flags2 & 0xfdffffff;
  }
  if (person->model == 6) {
LAB_00432e96:
    if ((uVar8 & 0x100000) != 0) goto LAB_00432e9e;
LAB_00432eaa:
    person->flags4 = person->flags4 & 0xf7ffffff;
  }
  else {
    if ((uVar8 & 0x4000) == 0) {
      if (person->model == 6) goto LAB_00432e96;
      goto LAB_00432eaa;
    }
LAB_00432e9e:
    person->flags4 = person->flags4 | 0x8000000;
  }
  puVar14 = &person->flags4;
  if ((*puVar14 & 0x8000000) == 0) {
    if ((person->vehicle == 0) || (bVar4 = true, (*puVar14 & 0x2000000) == 0)) {
      bVar4 = false;
    }
    if (bVar4) {
      order_target_position(poVar15,&person->waypoint_x);
    }
  }
  if ((order_types[poVar15->command].flags & 0x40000) == 0) {
    *puVar14 = *puVar14 & 0xfffffff7;
  }
  else {
    uVar9 = *puVar14;
    if ((uVar9 & 8) == 0) {
      if (person->vehicle == 0) {
        *puVar14 = uVar9 | 8;
      }
      else {
        pvVar3 = (T_vehicle *)object_by_id[person->vehicle];
        vehicle = (T_vehicle *)0x0;
        if (((pvVar3->flags2 & 1) == 0) && (pvVar3->class != 0)) {
          vehicle = pvVar3;
        }
        if (vehicle == (T_vehicle *)0x0) {
          *puVar14 = uVar9 | 8;
        }
        else {
          cVar6 = vehicle_unload_ready(vehicle,'\x01','\0');
          if ((cVar6 != '\0') && (cVar6 = leave_vehicle(person,'\0'), cVar6 != '\0')) {
            *puVar14 = *puVar14 | 8;
          }
        }
      }
    }
  }
  switch(poVar15->command) {
  case 6:
    if (((T_building_plan *)object_by_id[poVar15->a])->building == 0) {
      building_plan_inside_point((T_building_plan *)object_by_id[poVar15->a],(short *)&local_c);
    }
    else {
      building_plan_outside_point();
    }
    local_10 = CONCAT31(((B3 *)((uint8_t *)&(local_10) + 1))->v,(char)(local_c >> 8)) & 0xfffffffe;
    local_10 = CONCAT22(PART(local_10,2,2),CONCAT11((char)(local_c >> 0x18),(undefined1)local_10)) &
               0xfffffeff;
    poVar15->b = (ushort)local_10;
    break;
  case 7:
    if ((person->assignment & 0x8000) == 0) {
      drop_carried_timber(person,'\0');
    }
    break;
  case 10:
    pbVar11 = (T_building *)object_by_id[poVar15->a];
    if (pbVar11->class == 9) {
      uVar7 = pbVar11->smoke;
      poVar15->a = uVar7;
      pbVar11 = (T_building *)object_by_id[uVar7];
    }
    building_outside_point(pbVar11,(short *)&local_c);
    local_10 = CONCAT31(((B3 *)((uint8_t *)&(local_10) + 1))->v,(char)(local_c >> 8)) & 0xfffffffe;
    local_10 = CONCAT22(PART(local_10,2,2),CONCAT11((char)(local_c >> 0x18),(undefined1)local_10)) &
               0xfffffeff;
    poVar15->b = (ushort)local_10;
    break;
  case 0xb:
  case 0x13:
  case 0x15:
  case 0x19:
    if ((person->tribe == player_tribe) && (((byte)session_flags & 8) == 0)) {
      PART(game_state.level_result,0,1) = (byte)game_state.level_result | 8;
    }
    if (poVar15->command == 0xb) {
      if (((byte)game_state.game_flags & 2) == 0) {
        *(undefined1 *)&poVar15->b = 6;
        *(undefined1 *)((int)&poVar15->b + 1) = 6;
      }
      if (poVar15->object == 0) {
        *(uint *)creation_args_top = (uint)poVar15->a;
        *(uint *)&creation_args_top->field_0x4 = (uint)(byte)poVar15->b;
        creation_args_top->unit_ptr = (T_object *)(uint)*(byte *)((int)&poVar15->b + 1);
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        poVar12 = create_object(10,10,person->tribe,(T_position *)&person->x);
        if (poVar12 != (T_object *)0x0) {
          poVar15->object = poVar12->id;
        }
      }
    }
    else if ((poVar15->command == 0x13) &&
            (uVar9 = (poVar15->a & 0xfe) * 2 | poVar15->a & 0xfe00,
            (*(byte *)((int)&game_state.cells[0].flags + uVar9 * 4 + 1) & 2) != 0)) {
      poVar12 = (T_object *)0x0;
      uVar7 = (&game_state.cells[0].building)[uVar9 * 2] & 0x3ff;
      if ((uVar7 != 0) &&
         ((poVar13 = object_by_id[uVar7], (poVar13->flags2 & 1) == 0 && (poVar13->class != 0)))) {
        poVar12 = poVar13;
      }
      if ((poVar12 != (T_object *)0x0) && (poVar12->model == 0x13)) {
        poVar15->flags = poVar15->flags | 4;
      }
    }
    break;
  case 0x12:
    *puVar14 = *puVar14 | 0x80;
    break;
  case 0x1c:
    order_target_position(poVar15,&local_c);
    local_10 = local_c;
    iVar10 = cell_at_point(&local_10);
    if ((*(byte *)(iVar10 + 1) & 2) != 0) {
      building_outside_point
                ((T_building *)object_by_id[*(ushort *)(iVar10 + 8) & 0x3ff],(short *)&local_10);
    }
    person->anchor_x = (ushort)local_10;
    person->anchor_y = PART(local_10,2,2);
    center_in_cell(&person->anchor_x);
    poVar12 = (T_object *)0x0;
    person->resting_slot = person->resting_slot & 0xf0;
    person->resting_slot = 0;
    if (((poVar15->a != 0) && (poVar13 = object_by_id[poVar15->a], (poVar13->flags2 & 1) == 0)) &&
       (poVar13->class != 0)) {
      poVar12 = poVar13;
    }
    if ((poVar12 != (T_object *)0x0) && (poVar12->model == 5)) {
      drop_spy_disguise(poVar12);
    }
    break;
  case 0x1f:
    pbVar11 = (T_building *)building_at_person((T_object *)person,'\0');
    if (pbVar11 != (T_building *)0x0) {
      building_inside_point(pbVar11,(short *)&local_c);
      local_8.height = person->height;
      if ((person->flags2 & 0x20000) == 0) {
        person->x = (undefined2)local_c;
        person->y = PART(local_c,2,2);
        person->height = local_8.height;
      }
      else {
        move_object((T_object *)person,&local_8);
      }
      person->velocity_x = 0;
      person->velocity_height = 0;
      person->velocity_y = 0;
    }
  case 0x1e:
    sVar2 = person->tribe;
    game_state.tribes[sVar2].shaman_guards_changed = 1;
    puVar1 = &game_state.tribes[sVar2].shaman_guard_count;
    *puVar1 = *puVar1 + 1;
  }
  if ((uVar8 & 1) == 0) {
    if ((uVar8 & 4) == 0) {
      if ((uVar8 & 0x800) == 0) {
        if ((uVar8 & 0x242) != 0) goto LAB_00433354;
      }
      else if ((uVar8 & 0x200000) == 0) {
        uVar7 = poVar15->a;
        local_10 = CONCAT22(PART(local_10,2,2),uVar7);
        uVar5 = local_10;
        PART(local_10,0,1) = (undefined1)uVar7;
        ((B3 *)((uint8_t *)&(local_10) + 1))->v = SUB43(uVar5,1);
        local_10 = CONCAT31(((B3 *)((uint8_t *)&(local_10) + 1))->v,(undefined1)local_10) & 0xfffffefe;
        local_c = CONCAT22((ushort)PART(local_10,1,1) << 8,(uVar7 & 0xfe) << 8);
        set_planned_person_destination(person,&local_c);
      }
    }
    else {
LAB_00433354:
      person->target = poVar15->a;
    }
  }
  else if ((uVar8 & 0x200000) == 0) {
    set_planned_person_destination(person,&poVar15->a);
  }
  person->order_state = poVar15->command;
  leave_marching_formation(person);
  delay_formation_join(person);
  if ((order_types[poVar15->command].flags & 0x10) == 0) {
    person->assignment = person->assignment & 0xfff7;
  }
  else {
    *(byte *)&person->assignment = (byte)person->assignment | 8;
  }
LAB_00433396:
  if (((person->saved_vehicle == 0) && (person->vehicle != 0)) &&
     (game_state.tribes[person->tribe].player_type == 2)) {
    person->saved_vehicle = person->vehicle;
  }
  person->flags2 = person->flags2 | 0x40000000;
  uVar7 = person->assignment & 0x7fff;
  person->substate = 0;
  person->assignment = uVar7;
  person->animation_mode = 0;
  person->work_target = 0;
  person->assignment = uVar7 | 0x10;
  person->order_aux = 0;
  person->assignment = CONCAT11((char)(uVar7 >> 8),(char)(uVar7 | 0x10)) | 0x100;
  if (person->vehicle != 0) {
    poVar12 = object_by_id[person->vehicle];
    poVar13 = (T_object *)0x0;
    if (((poVar12->flags2 & 1) == 0) && (poVar12->class != 0)) {
      poVar13 = poVar12;
    }
    if (poVar13 != (T_object *)0x0) {
      *(uint *)&poVar13->field_0x92 = *(uint *)&poVar13->field_0x92 & 0xfffffdff;
    }
  }
  return;
}
