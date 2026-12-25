#include "../original.h"

// 004615f0
/* Run the level script, then one maintenance or task step */

void process_computer_tribe(T_tribe *tribe)

{
  int *piVar1;
  ushort uVar2;
  T_person *ppVar3;
  T_object *poVar4;
  undefined2 uVar5;
  byte bVar6;
  char cVar7;
  short sVar8;
  int iVar9;
  int iVar10;
  uint uVar11;
  uint *puVar12;
  undefined3 extraout_var;
  undefined2 extraout_var_00;
  T_object *object;
  byte *pbVar13;
  T_building *pbVar14;
  ushort local_c;
  undefined1 uStack_9;
  undefined4 local_8;
  undefined4 local_4;

  if (tribe->spell_delay != 0) {
    tribe->spell_delay = tribe->spell_delay - 1;
  }
  iVar9 = has_spell_use_limit(tribe);
  if (iVar9 != 0) {
    iVar9 = 0;
    pbVar13 = tribe->spell_uses + 2;
    do {
      if ((((*(short *)pbVar13 != 0) &&
           (sVar8 = *(short *)pbVar13 + -1, *(short *)pbVar13 = sVar8, sVar8 == 0)) &&
          (pbVar13[-2] != 0)) && (bVar6 = pbVar13[-2] - 1, pbVar13[-2] = bVar6, bVar6 != 0)) {
        sVar8 = spell_use_recovery_time(tribe,iVar9);
        *(short *)pbVar13 = sVar8;
      }
      pbVar13 = pbVar13 + 4;
      iVar9 = iVar9 + 1;
    } while (iVar9 < 0x16);
  }
  cancel_tasks_without_target(tribe);
  run_level_script(tribe,(T_tribe_spscr *)((int)game_state.routes + tribe->index * 0x3108 + 0x7b89));
  iVar9 = (int)tribe->index + game_state.turn;
  if ((iVar9 + 0xdU & 0x3f) == 0) {
    if (tribe->base_set != 0) {
      uVar2 = tribe->base_cell;
      pbVar14 = tribe->buildings;
      local_8 = CONCAT22(PART(local_8,2,2),uVar2);
      local_4 = 0;
      if (pbVar14 != (T_building *)0x0) {
        PART(local_8,1,1) = (byte)(uVar2 >> 8);
        local_8 = (uint)PART(local_8,1,1);
        do {
          local_c = CONCAT11((char)(pbVar14->y >> 8),(char)(pbVar14->x >> 8)) & 0xfefe;
          iVar9 = byte_distance_wrapped((char)uVar2,(char)local_c);
          uStack_9 = (undefined1)(local_c >> 8);
          iVar10 = byte_distance_wrapped(local_8,uStack_9);
          iVar9 = iVar10 * iVar10 + iVar9 * iVar9;
          if (local_4 < iVar9) {
            local_4 = iVar9;
          }
          pbVar14 = (T_building *)pbVar14->next_in_list;
        } while (pbVar14 != (T_building *)0x0);
      }
      iVar9 = isqrt(local_4);
      iVar9 = (iVar9 >> 1) + (uint)game_state.computer_attributes[tribe->index][0xe];
      if ((int)(uint)tribe->base_radius < iVar9) {
        tribe->base_radius = (byte)iVar9;
      }
    }
  }
  else if ((iVar9 + 1U & 0x3f) == 0) {
    produce_computer_tasks();
  }
  else {
    step_computer_task(tribe);
  }
  step_shaman_defense_post(tribe);
  uVar11 = cast_shore_blast(tribe);
  swap_hut_residents(tribe);
  refresh_building_territory(tribe);
  start_requested_defense(tribe);
  if (uVar11 == 0) {
    step_computer_spells(tribe);
  }
  iVar9 = 0;
  puVar12 = &tribe->tasks[0].flags;
  do {
    if ((*puVar12 & 1) == 0) goto LAB_004617de;
    puVar12 = (uint *)((int)puVar12 + 0x52);
    iVar9 = iVar9 + 1;
  } while (iVar9 < 10);
  iVar9 = -1;
LAB_004617de:
  if (((tribe->index * 2 + game_state.turn) - 5 & 0xf) == 0) {
    for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list) {
      iVar10 = is_route_blocked(ppVar3);
      if (iVar10 != 0) {
        iVar10 = is_guarding_2(ppVar3);
        if ((iVar10 == 0) && (cVar7 = has_sermon_order(ppVar3), cVar7 == '\0')) {
          if (((iVar9 != -1) && (iVar10 = is_person_being_fetched(tribe,ppVar3), iVar10 == 0)) &&
             (iVar10 = can_start_task(tribe,0x11,0), iVar10 != 0)) {
            uVar2 = ppVar3->id;
            uVar11 = tribe->tasks[iVar9].flags;
            tribe->tasks[iVar9].flags = uVar11 | 1;
            tribe->tasks[iVar9].flags = uVar11 & 0xfffffffd | 1;
            tribe->tasks[iVar9].type = 0x11;
            tribe->tasks[iVar9].target = (uint)uVar2;
            tribe->tasks[iVar9].requested = 0;
            tribe->tasks[iVar9].extra = 0;
            tribe->tasks[iVar9].phase = 0;
            clear_task_objects(tribe,iVar9);
            iVar9 = -1;
          }
        }
        else {
          clear_person_orders(ppVar3);
          cancel_obstacle_steering((T_object *)ppVar3);
          if ((ppVar3->flags2 & 0x100000) == 0) {
            ppVar3->previous_state = ppVar3->state;
            if (((byte)game_state.game_flags & 2) == 0) {
              bVar6 = ppVar3->model;
LAB_004618f9:
              bVar6 = person_types[bVar6].default_state;
            }
            else {
              bVar6 = ppVar3->model;
              if (bVar6 != 7) goto LAB_004618f9;
              bVar6 = 0x27;
            }
            empty_unit_function(ppVar3);
            ppVar3->state = bVar6;
            init_object_state((T_object *)ppVar3);
          }
          PART(local_8,0,2) = ppVar3->x;
          PART(local_8,2,2) = ppVar3->y;
          PART(local_4,0,2) =
               CONCAT11((char)((ushort)PART(local_8,2,2) >> 8),(char)((ushort)(short)local_8 >> 8));
          uVar11 = ((ushort)local_4 & 0xfe) * 2 | (ushort)local_4 & 0xfe00;
          if ((*(byte *)((int)&game_state.cells[0].flags + uVar11 * 4 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar11 * 2] & 0x3ff]
                       ,(short *)&local_8);
          }
          ppVar3->anchor_x = (short)local_8;
          ppVar3->anchor_y = PART(local_8,2,2);
          center_in_cell(&ppVar3->anchor_x);
          ppVar3->resting_slot = ppVar3->resting_slot & 0xf0;
          ppVar3->resting_slot = 0;
        }
      }
    }
  }
  if (((tribe->index * 2 + game_state.turn + 3 & 0xf) == 0) &&
     (iVar9 = can_start_task(tribe,0x13,0), iVar9 != 0)) {
    iVar9 = 0;
    puVar12 = &tribe->tasks[0].flags;
    do {
      if ((*puVar12 & 1) == 0) goto LAB_004619f3;
      puVar12 = (uint *)((int)puVar12 + 0x52);
      iVar9 = iVar9 + 1;
    } while (iVar9 < 10);
    iVar9 = -1;
LAB_004619f3:
    if (iVar9 != -1) {
      for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list)
      {
        uVar2 = ppVar3->vehicle;
        if ((uVar2 != 0) && ((person_state_types[ppVar3->state].flags & 8) != 0)) {
          object = (T_object *)0x0;
          if ((uVar2 != 0) &&
             ((poVar4 = object_by_id[uVar2], (poVar4->flags2 & 1) == 0 && (poVar4->class != 0)))) {
            object = poVar4;
          }
          if ((((object != (T_object *)0x0) && (ppVar3->id == *(ushort *)&object->field_0x7a)) &&
              ('\0' < (char)object->field_0x9e)) &&
             (((object->field_0xa3 == '\0' && (iVar10 = vehicle_task(object), iVar10 == 0)) &&
              (((object->field_0x93 & 2) == 0 &&
               (bVar6 = is_vehicle_at_home(tribe,object), CONCAT31(extraout_var,bVar6) == 0)))))) {
            uVar11 = tribe->tasks[iVar9].flags;
            tribe->tasks[iVar9].flags = uVar11 | 1;
            tribe->tasks[iVar9].flags = uVar11 & 0xfffffffd | 1;
            tribe->tasks[iVar9].type = 0x13;
            tribe->tasks[iVar9].target = 0;
            tribe->tasks[iVar9].requested = 0;
            tribe->tasks[iVar9].extra = 0;
            tribe->tasks[iVar9].phase = 3;
            clear_task_objects(tribe,iVar9);
            *(undefined2 *)&tribe->tasks[iVar9].field_0x18 = 0;
            *(ushort *)&tribe->tasks[iVar9].field_0x16 = object->id;
            break;
          }
        }
      }
    }
  }
  if ((sbyte)(tribe->index * '\x02' + (char)game_state.turn) == -0x11) {
    for (pbVar14 = tribe->buildings; pbVar14 != (T_building *)0x0;
        pbVar14 = (T_building *)pbVar14->next_in_list) {
      if (pbVar14->model == 0xd) {
        local_8 = CONCAT31(((B3 *)((uint8_t *)&(local_8) + 1))->v,(char)(pbVar14->anchor_x >> 8)) & 0xfffffffe;
        local_8 = CONCAT22(PART(local_8,2,2),CONCAT11((char)(pbVar14->anchor_y >> 8),(char)local_8)) &
                  0xfffffeff;
        cVar7 = PART(local_8,1,1);
        uVar5 = PART(local_8,2,2);
        switch((short)((int)((int)(short)pbVar14->angle +
                            ((int)(short)pbVar14->angle >> 0x1f & 0x1ffU)) >> 9)) {
        case 0:
          PART(local_8,0,2) = CONCAT11(cVar7 + '\x06',(char)local_8);
          local_8 = CONCAT22(uVar5,(short)local_8);
          break;
        case 1:
          local_8 = CONCAT31(((B3 *)((uint8_t *)&(local_8) + 1))->v,(char)local_8 + '\x06');
          break;
        case 2:
          PART(local_8,0,2) = CONCAT11(cVar7 + -6,(char)local_8);
          local_8 = CONCAT22(uVar5,(short)local_8);
          break;
        case 3:
          local_8 = CONCAT31(((B3 *)((uint8_t *)&(local_8) + 1))->v,(char)local_8 + -6);
        }
        iVar9 = count_connected_water(local_8,100);
        if (iVar9 < 100) {
          if (game_state.computer_attributes[tribe->index][0x2c] != 0) {
            set_dismantling(pbVar14,'\x01');
          }
          game_state.computer_attributes[tribe->index][0x2d] = 1;
        }
        break;
      }
    }
  }
  if (((tribe->computer_flags & 0x80000) != 0) &&
     (iVar9 = is_cell_defended(tribe,tribe->shot_victim_cell), iVar9 == 0)) {
    iVar10 = 0;
    puVar12 = &tribe->tasks[0].flags;
    iVar9 = 10;
    do {
      if (((*puVar12 & 1) != 0) && (*(byte *)((int)puVar12 + 0x11) == 0x18)) {
        iVar10 = iVar10 + 1;
      }
      puVar12 = (uint *)((int)puVar12 + 0x52);
      iVar9 = iVar9 + -1;
    } while (iVar9 != 0);
    if (iVar10 < 1) {
      iVar9 = count_firewarriors_near(tribe,(int)tribe->index,tribe->shot_victim_cell,4);
      if (4 < iVar9) {
        tribe->computer_flags = tribe->computer_flags & 0xfff7ffff;
        return;
      }
      local_8 = CONCAT22(PART(local_8,2,2),tribe->shot_victim_cell);
      find_free_cell_towards(&local_8,5,CONCAT22(extraout_var_00,tribe->shot_cell));
      iVar9 = 0;
      puVar12 = &tribe->tasks[0].flags;
      do {
        if ((*puVar12 & 1) == 0) goto LAB_00461c7a;
        puVar12 = (uint *)((int)puVar12 + 0x52);
        iVar9 = iVar9 + 1;
      } while (iVar9 < 10);
      iVar9 = -1;
LAB_00461c7a:
      if (iVar9 != -1) {
        tribe->computer_flags = tribe->computer_flags & 0xfff7ffff;
        uVar11 = tribe->tasks[iVar9].flags;
        tribe->tasks[iVar9].flags = uVar11 | 1;
        tribe->tasks[iVar9].flags = uVar11 & 0xfffffffd | 1;
        tribe->tasks[iVar9].type = 0x18;
        tribe->tasks[iVar9].target = 0;
        tribe->tasks[iVar9].requested = 0;
        tribe->tasks[iVar9].extra = 0;
        tribe->tasks[iVar9].phase = 0;
        clear_task_objects(tribe,iVar9);
        piVar1 = &tribe->tasks[iVar9].remaining;
        *piVar1 = -1;
        tribe->tasks[iVar9].elapsed = -1;
        *(undefined2 *)piVar1 = 0;
        *(undefined2 *)&tribe->tasks[iVar9].field_0x10 = 0xffff;
        tribe->tasks[iVar9].field_0x18 = 0;
        tribe->tasks[iVar9].field_0x1c = 0;
        tribe->tasks[iVar9].field_0x20 = 4;
        tribe->tasks[iVar9].field_0x24 = 0;
        tribe->tasks[iVar9].field_0x29 = 0;
        tribe->tasks[iVar9].field_0x2a = 0;
        tribe->tasks[iVar9].scratch = local_8 & 0xffff;
        return;
      }
    }
    else {
      tribe->computer_flags = tribe->computer_flags & 0xfff7ffff;
    }
  }
  return;
}
