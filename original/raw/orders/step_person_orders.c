#include "../original.h"

// 00432590
/* Per-turn work of the current order, by command number */

undefined1 step_person_orders(T_person *person)

{
  bool bVar1;
  bool bVar2;
  char cVar3;
  sbyte sVar4;
  byte slot;
  T_vehicle *vehicle;
  uint uVar5;
  int iVar6;
  uint uVar7;
  T_object *poVar8;
  uint uVar9;
  T_order *poVar10;
  undefined1 local_11;
  struct __attribute__((packed)) { uint local_10; uint local_c; uint local_8; int local_4; } frame_10;

  uVar9 = 0;
  poVar10 = (T_order *)0x0;
  bVar2 = false;
  local_11 = 0;
  uVar7 = (uint)person->immediate_order;
  frame_10.local_4 = 0;
  frame_10.local_8 = 0;
  uVar5 = uVar7;
  if ((uVar7 != 0) ||
     (uVar5 = (uint)person->orders[person->order_cursor], person->orders[person->order_cursor] != 0)
     ) {
    poVar10 = game_state.orders + uVar5;
  }
  if (poVar10 == (T_order *)0x0) {
    bVar2 = true;
    goto LAB_00432a5d;
  }
  if ((poVar10->flags & 1) == 0) {
    if ((person->flags4 & 0x10000000) != 0) {
      bVar2 = true;
      frame_10.local_4 = 1;
    }
  }
  else {
    uVar9 = 1;
  }
  if (uVar9 != 0) goto LAB_00432a65;
  uVar9 = 0;
  if (bVar2) goto LAB_00432a5d;
  if ((person->counter & 7) == 0) {
    if ((person->flags3 & 0x80) != 0) {
      if (person->vehicle != 0) {
        frame_10.local_c = 0;
        if (uVar7 == 0) {
          frame_10.local_10 = (uint)person->order_cursor;
          uVar7 = (uint)person->orders[frame_10.local_10];
          if (uVar7 != 0) goto LAB_00432663;
        }
        else {
LAB_00432663:
          frame_10.local_c = uVar7 * 10 + 0x938830;
        }
        if (frame_10.local_c != 0) {
          order_target_position(frame_10.local_c,&frame_10.local_10);
          cVar3 = leave_attack_vehicle(person,(short *)&frame_10.local_10,'\0');
          if (cVar3 != '\0') {
            person->flags3 = person->flags3 & 0xffffff7f;
          }
          goto LAB_004326b0;
        }
      }
      person->flags3 = person->flags3 & 0xffffff7f;
    }
LAB_004326b0:
    if ((order_types[person->order_state].flags & 0x40000) == 0) {
      person->flags4 = person->flags4 & 0xfffffff7;
    }
    else if ((person->flags4 & 8) == 0) {
      if (person->vehicle == 0) {
        person->flags4 = person->flags4 | 8;
      }
      else {
        vehicle = (T_vehicle *)live_object(person->vehicle);
        if (vehicle == (T_vehicle *)0x0) {
          person->flags4 = person->flags4 | 8;
        }
        else {
          cVar3 = vehicle_unload_ready(vehicle,'\x01','\0');
          if ((cVar3 != '\0') && (cVar3 = leave_vehicle(person,'\0'), cVar3 != '\0')) {
            person->flags4 = person->flags4 | 8;
          }
        }
      }
    }
  }
  uVar5 = frame_10.local_10;
  switch(poVar10->command) {
  case 3:
    uVar9 = step_move_order(person,(uint)poVar10);
    break;
  case 4:
    uVar9 = step_follow_object_order(person);
    break;
  case 5:
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 6:
    uVar9 = step_building_order(person,&poVar10->command);
    break;
  case 7:
    uVar9 = step_timber_harvest(person,(int)poVar10);
    break;
  case 8:
    uVar9 = step_enter_building_order(person);
    break;
  case 9:
    frame_10.local_10 = frame_10.local_10 & 0xffffff00;
    if ((person->counter & 1) == 0) {
      uVar9 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar7 = (int)uVar9 >> 0x1f;
      ((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v = SUB43(uVar5,1);
      if (((int)((uVar9 ^ uVar7) - uVar7) < 0x70) &&
         (uVar5 = (int)(short)person->goal_y - (int)(short)person->y, uVar9 = (int)uVar5 >> 0x1f,
         (int)((uVar5 ^ uVar9) - uVar9) < 0x70)) {
        frame_10.local_10 = CONCAT31(((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v,1);
      }
      else {
        frame_10.local_10 = (uint)((B3 *)((uint8_t *)&(frame_10.local_10) + 1))->v << 8;
      }
      if ((byte)frame_10.local_10 != '\0') {
        drop_carried_timber(person,'\0');
      }
    }
    uVar9 = frame_10.local_10 & 0xff;
    goto sw_00432731_caseD_9;
  case 10:
    uVar9 = step_dismantle_order(person,&poVar10->command);
    break;
  case 0xb:
    uVar9 = step_guard_area_order(person,(int)poVar10);
    break;
  default:
    goto sw_00432731_caseD_9;
  case 0xd:
    uVar9 = step_spy_tree_sabotage(person,(int)poVar10);
    break;
  case 0xe:
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 0xf:
    uVar9 = step_spy_building_sabotage(person,(int)poVar10);
    break;
  case 0x10:
    start_spy_disguise(person,(char)poVar10->a);
    if ((person->vehicle != 0) && (poVar8 = object_by_id[person->vehicle], poVar8 != (T_object *)0x0))
    {
      sVar4 = copied_tribe(person);
      poVar8->tribe = sVar4;
    }
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 0x11:
    uVar9 = step_sermon_order(person,(int)poVar10);
    break;
  case 0x12:
    uVar9 = step_start_order(person,&poVar10->command);
    break;
  case 0x13:
    uVar9 = step_attack_order(person,(char *)poVar10);
    break;
  case 0x14:
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 0x15:
    uVar9 = step_attack_order(person,(char *)poVar10);
    break;
  case 0x16:
    uVar9 = step_board_vehicle_order(person,(int)poVar10);
    break;
  case 0x17:
    uVar9 = 1;
    leave_attack_vehicle(person,(short *)&poVar10->a,'\x01');
    goto sw_00432731_caseD_9;
  case 0x18:
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 0x19:
    frame_10.local_c = frame_10.local_c & 0xffffff00;
    cVar3 = step_move_order(person,(uint)poVar10);
    if (cVar3 != '\0') {
      frame_10.local_c = CONCAT31(((B3 *)((uint8_t *)&(frame_10.local_c) + 1))->v,1);
      order_target_position(poVar10,&frame_10.local_10);
      iVar6 = cell_at_point(&frame_10.local_10);
      poVar8 = object_by_id[*(short *)(iVar6 + 6)];
      if (poVar8 != (T_object *)0x0) {
        do {
          if ((poVar8->class == 10) && (poVar8->model == 0x10)) {
            *(undefined2 *)&poVar8->field_0x70 = 0;
            goto LAB_00432934;
          }
          poVar8 = object_by_id[poVar8->cell_next];
        } while (poVar8 != (T_object *)0x0);
        uVar9 = frame_10.local_c & 0xff;
        goto sw_00432731_caseD_9;
      }
    }
LAB_00432934:
    uVar9 = frame_10.local_c & 0xff;
    goto sw_00432731_caseD_9;
  case 0x1a:
    uVar9 = 1;
    goto sw_00432731_caseD_9;
  case 0x1b:
    uVar9 = step_worship_order(person);
    break;
  case 0x1c:
    uVar9 = step_direct_attack((T_object *)person,(int)poVar10);
    break;
  case 0x1d:
    poVar8 = object_by_id[poVar10->a];
    if (person->substate == 0) {
      person->substate = 1;
      PART(frame_10.local_10,0,2) = poVar8->x;
      PART(frame_10.local_10,2,2) = poVar8->y;
      frame_10.local_c = frame_10.local_10;
      iVar6 = cell_at_point(&frame_10.local_c);
      if ((*(byte *)(iVar6 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_10.local_c);
      }
      set_person_anchor(person,(ushort *)&frame_10.local_c);
      set_planned_person_destination(person,&frame_10.local_10);
    }
    if (((person->counter & 1) == 0) &&
       (cVar3 = points_within_box(&person->x,0x38,&person->goal_x,0x38), cVar3 != '\0')) {
      stop_person_movement(person);
    }
    uVar9 = (uint)(*(short *)&poVar8->field_0x7a != 0);
    goto sw_00432731_caseD_9;
  case 0x1e:
    uVar9 = step_guard_shaman_order(person);
    break;
  case 0x1f:
    uVar9 = step_sermon_order(person,(int)poVar10);
    break;
  case 0x20:
    uVar9 = step_sermon_order(person,(int)poVar10);
    break;
  case 0x21:
    uVar9 = step_vault_task(person);
  }
  uVar9 = uVar9 & 0xff;
sw_00432731_caseD_9:
  if (((PART(level_flags_2,2,1) & 4) == 0) && ((person->assignment & 8) != 0)) {
    join_marching_formation(person);
  }
LAB_00432a5d:
  if (uVar9 != 0) {
LAB_00432a65:
    person->flags3 = person->flags3 & 0xfffffffe;
    PART(frame_10.local_c,0,2) = person->x;
    PART(frame_10.local_c,2,2) = person->y;
    frame_10.local_8 = 1;
    if (poVar10 == (T_order *)0x0) {
      frame_10.local_10 = frame_10.local_c;
      iVar6 = cell_at_point(&frame_10.local_10);
      if ((*(byte *)(iVar6 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_10.local_10);
      }
LAB_00432b4f:
      set_person_anchor(person,(ushort *)&frame_10.local_10);
    }
    else if ((order_types[poVar10->command].flags & 0x100) == 0) {
      if ((order_types[poVar10->command].flags & 0x20) == 0) {
        frame_10.local_10 = frame_10.local_c;
        iVar6 = cell_at_point(&frame_10.local_10);
        if ((*(byte *)(iVar6 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_10.local_10);
        }
      }
      else {
        order_target_position(poVar10,&frame_10.local_c);
        frame_10.local_10 = frame_10.local_c;
        move_point_out_of_building(person,&frame_10.local_10);
      }
      goto LAB_00432b4f;
    }
    bVar1 = true;
    if (person->immediate_order == 0) {
      if ((order_types[person->order_state].flags & 0x8000) == 0) {
        slot = person->order_cursor;
      }
      else {
        bVar1 = false;
        slot = (byte)frame_10.local_10;
      }
    }
    else {
      slot = 0xff;
    }
    if (bVar1) {
      remove_person_order(person,slot);
    }
    cVar3 = advance_person_order(person);
    if (cVar3 == '\0') {
      bVar2 = true;
    }
  }
  if (!bVar2) {
    return 0;
  }
  if (frame_10.local_8 == 0) {
    PART(frame_10.local_8,0,2) = person->x;
    PART(frame_10.local_8,2,2) = person->y;
    if (poVar10 == (T_order *)0x0) {
      frame_10.local_10 = frame_10.local_8;
      iVar6 = cell_at_point(&frame_10.local_10);
      if ((*(byte *)(iVar6 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_10.local_10);
      }
    }
    else {
      if ((order_types[poVar10->command].flags & 0x100) != 0) goto LAB_00432ca8;
      if ((order_types[poVar10->command].flags & 0x20) == 0) {
        frame_10.local_10 = frame_10.local_8;
        iVar6 = cell_at_point(&frame_10.local_10);
        if ((*(byte *)(iVar6 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[*(ushort *)(iVar6 + 8) & 0x3ff],(short *)&frame_10.local_10);
        }
      }
      else {
        order_target_position(poVar10,&frame_10.local_8);
        frame_10.local_10 = frame_10.local_8;
        move_point_out_of_building(person,&frame_10.local_10);
      }
    }
    set_person_anchor(person,(ushort *)&frame_10.local_10);
  }
LAB_00432ca8:
  if (((person->flags3 & 0x10000000) != 0) ||
     ((((poVar10 != (T_order *)0x0 && ((poVar10->flags & 0x40) != 0)) &&
       ((poVar10->flags & 0x80) == 0)) && (poVar10->command != 0x16)))) {
    leave_vehicle(person,'\0');
  }
  person->flags3 = person->flags3 & 0xefffffff;
  if (frame_10.local_4 == 0) {
    local_11 = person_state_after_orders(person);
  }
  else if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 0x21;
    init_object_state((T_object *)person);
  }
  return local_11;
}
