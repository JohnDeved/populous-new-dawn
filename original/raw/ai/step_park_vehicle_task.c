#include "../original.h"

// 004caac0
/* Task 19: bring a manned vehicle home and unload surplus drivers */

void step_park_vehicle_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  bool bVar1;
  char cVar2;
  byte bVar3;
  undefined2 uVar4;
  ushort uVar5;
  T_building *pbVar6;
  undefined4 uVar7;
  undefined3 extraout_var;
  uint uVar8;
  char *pcVar9;
  undefined2 extraout_var_00;
  int *piVar10;
  int iVar11;
  T_object *poVar12;
  ushort *puVar13;
  T_object *poVar14;
  uint uVar15;
  T_object *poVar16;
  undefined2 local_2e;
  undefined4 local_2c;
  undefined8 local_28;

  task = param_1->tasks + param_2;
  if ((task->flags & 2) != 0) {
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    task->phase = 2;
  case 2:
    *(undefined2 *)&task->field_0x18 = 0;
    *(undefined2 *)&task->field_0x16 = 0;
    iVar11 = find_vehicle_to_park(param_1);
    if (iVar11 != 0) {
      *(undefined2 *)&task->field_0x16 = *(undefined2 *)(iVar11 + 0x24);
      task->phase = 3;
      return;
    }
    task->phase = 0xc;
    break;
  case 3:
    task->field_0x20 = 0;
    task->field_0x23 = 0;
    poVar12 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      poVar12 = poVar14;
    }
    if (poVar12 == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    if ((poVar12->model == 3) || (poVar12->model == 4)) {
      local_2c = (T_object *)(uint)game_state.computer_attributes[param_1->index][0x26];
      iVar11 = count_idle_manned_vehicles(param_1,3,4);
      task->field_0x21 = 1;
      if (iVar11 <= (int)local_2c) {
        task->field_0x21 = 0;
      }
      uVar7 = computer_base_cell(param_1);
      *(short *)&task->field_0x12 = (short)uVar7;
      vehicle_cells_around((int)&local_28 + 4,uVar7,3);
      piVar10 = (int *)((int)&local_28 + 4);
      iVar11 = 0;
      do {
        if (*piVar10 != -1) break;
        piVar10 = piVar10 + 1;
        iVar11 = iVar11 + 1;
      } while (piVar10 < &stack0x00000000);
      if (iVar11 == 9) {
        iVar11 = -1;
      }
      if (iVar11 != -1) {
        *(short *)&task->field_0x12 = (short)*(undefined4 *)((int)&local_28 + iVar11 * 4 + 4);
      }
      local_2c = (T_object *)CONCAT22(PART(local_2c,2,2),*(undefined2 *)&task->field_0x12);
      uVar7 = local_2c;
      PART(local_2c,0,1) = (byte)*(undefined2 *)&task->field_0x12;
      ((B3 *)((uint8_t *)&(local_2c) + 1))->v = SUB43(uVar7,1);
      local_2c = (T_object *)(CONCAT31(((B3 *)((uint8_t *)&(local_2c) + 1))->v,(byte)local_2c) & 0xfffffefe);
      PART(local_28,0,2) = (ushort)(byte)local_2c << 8;
      PART(local_28,2,2) = (ushort)PART(local_2c,1,1) << 8;
      iVar11 = calc_squared_distance_toroidal((T_position *)&local_28,(T_position *)&poVar12->x);
      if ((iVar11 < 0x1900001) &&
         (bVar3 = is_vehicle_at_home(param_1,poVar12), CONCAT31(extraout_var,bVar3) != 0)) {
        uVar8 = *(uint *)&poVar12->field_0x92 | 0x200;
        *(uint *)&poVar12->field_0x92 = uVar8;
        *(uint *)&poVar12->field_0x92 = 1 << (param_1->index + 3U & 0x1f) | uVar8;
        if (poVar12->field_0x9e != '\0') {
          task->phase = 8;
          return;
        }
        task->phase = 2;
        return;
      }
      task->phase = 4;
      return;
    }
    task->field_0x21 = 0;
    local_2c = (T_object *)0x0;
    if (((*(ushort *)&poVar12->field_0x7a != 0) &&
        (poVar14 = object_by_id[*(ushort *)&poVar12->field_0x7a], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      local_2c = poVar14;
    }
    if (local_2c == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    cVar2 = vehicle_boardable(poVar12);
    if (cVar2 == '\0') {
      uVar5 = computer_base_cell(param_1);
      iVar11 = find_route_to_cell(local_2c,uVar5);
      if (iVar11 != 0) {
        bVar1 = false;
        if ((game_state.routes[iVar11].flags & 1) != 0) {
          uVar15 = (uint)game_state.routes[iVar11].point_count;
          uVar8 = uVar15 - 1;
          if (-1 < (int)uVar8) {
            pcVar9 = (char *)(iVar11 * 0x6d + 0x955c37 + uVar8 * 4);
            do {
              if (*pcVar9 != '\0') {
                if (uVar15 - uVar8 == 1) {
                  task->field_0x12 = game_state.routes[iVar11].points[uVar8].x;
                  bVar3 = game_state.routes[iVar11].points[uVar8].y;
                }
                else {
                  task->field_0x12 = game_state.routes[iVar11].points[uVar8 + 1].x;
                  bVar3 = game_state.routes[iVar11].points[uVar8 + 1].y;
                }
                task->field_0x13 = bVar3;
                bVar1 = true;
                break;
              }
              pcVar9 = pcVar9 + -4;
              uVar8 = uVar8 - 1;
            } while (uVar8 < 0x80000000);
          }
        }
        if (!bVar1) {
          uVar8 = *(uint *)&poVar12->field_0x92 | 0x200;
          *(uint *)&poVar12->field_0x92 = uVar8;
          *(uint *)&poVar12->field_0x92 = 1 << (param_1->index + 3U & 0x1f) | uVar8;
          if (poVar12->field_0x9e != '\0') {
            task->phase = 8;
            task->field_0x23 = 1;
            return;
          }
          task->phase = 2;
          task->field_0x23 = 1;
          return;
        }
        local_2c = (T_object *)(uint)game_state.computer_attributes[param_1->index][0x25];
        iVar11 = count_idle_manned_vehicles(param_1,1,2);
        if ((int)local_2c < iVar11) {
          uVar4 = computer_base_cell(param_1);
          *(undefined2 *)&task->field_0x12 = uVar4;
          task->phase = 4;
          task->field_0x23 = 1;
          return;
        }
        iVar11 = find_water_near(CONCAT22(extraout_var_00,*(undefined2 *)&task->field_0x12),
                                 &local_2c,2);
        if (iVar11 != 0) {
          *(ushort *)&task->field_0x1e = (ushort)local_2c;
          task->field_0x20 = 1;
        }
        task->phase = 4;
        task->field_0x23 = 1;
        return;
      }
    }
    uVar4 = computer_base_cell(param_1);
    *(undefined2 *)&task->field_0x12 = uVar4;
    pbVar6 = param_1->buildings;
    if (pbVar6 != (T_building *)0x0) {
      while (pbVar6->model != 0xd) {
        pbVar6 = (T_building *)pbVar6->next_in_list;
        if (pbVar6 == (T_building *)0x0) {
          task->phase = 4;
          return;
        }
      }
      PART(local_2c,0,2) =
           CONCAT11((char)(pbVar6->anchor_y >> 8),(char)(pbVar6->anchor_x >> 8)) & 0xfefe;
      PART(local_2e,0,1) = (char)(ushort)local_2c;
      PART(local_2e,1,1) = (char)((ushort)local_2c >> 8);
      uVar5 = (ushort)local_2c;
      switch((short)((int)((int)(short)pbVar6->angle + ((int)(short)pbVar6->angle >> 0x1f & 0x1ffU))
                    >> 9)) {
      case 0:
        PART(local_2c,0,2) = 0;
        local_2e = CONCAT11(PART(local_2e,1,1) + '\x06',(char)local_2e);
        PART(local_28,4,1) = '\x02';
        uVar5 = local_2e;
        break;
      case 1:
        PART(local_2c,0,2) = 2;
        local_2e = CONCAT11(PART(local_2e,1,1),(char)local_2e + '\x06');
        PART(local_28,4,1) = '\0';
        uVar5 = local_2e;
        break;
      case 2:
        PART(local_2c,0,2) = 0;
        local_2e = CONCAT11(PART(local_2e,1,1) + -6,(char)local_2e);
        PART(local_28,4,1) = -2;
        uVar5 = local_2e;
        break;
      case 3:
        PART(local_2c,0,2) = 0xfffe;
        local_2e = CONCAT11(PART(local_2e,1,1),(char)local_2e + -6);
        PART(local_28,4,1) = '\x02';
        uVar5 = local_2e;
      }
      local_2e = uVar5;
      iVar11 = 0;
      *(ushort *)&task->field_0x12 = local_2e;
      do {
        local_2e = CONCAT11(PART(local_2e,1,1) + PART(local_28,4,1),(char)local_2e + (byte)local_2c);
        if ((terrain_categories
             [(&game_state.cells[0].category)[((local_2e & 0xfe) * 2 | local_2e & 0xfe00) * 4] & 0xf
             ].kind & 2) == 0) break;
        iVar11 = iVar11 + 1;
        *(ushort *)&task->field_0x12 = local_2e;
      } while (iVar11 < 2);
    }
    task->phase = 4;
    return;
  case 4:
    acquire_task_selection(param_1,(int)task,5);
    return;
  case 5:
    poVar12 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      poVar12 = poVar14;
    }
    if (poVar12 == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    poVar14 = (T_object *)0x0;
    if (((*(ushort *)&poVar12->field_0x7a != 0) &&
        (poVar16 = object_by_id[*(ushort *)&poVar12->field_0x7a], (poVar16->flags2 & 1) == 0)) &&
       (poVar16->class != 0)) {
      poVar14 = poVar16;
    }
    if ((poVar14 != (T_object *)0x0) && ((person_state_types[poVar14->state].flags & 8) != 0)) {
      *(ushort *)&task->field_0x18 = poVar14->id;
      if ((poVar14->flags2 & 0x100000) == 0) {
        poVar14->field_0x7d = poVar14->state;
        empty_unit_function(poVar14);
        poVar14->state = 0xe;
        init_object_state(poVar14);
      }
      task->phase = 6;
      param_1->command_delay = 0x14;
      return;
    }
    *(uint *)&poVar12->field_0x92 =
         *(uint *)&poVar12->field_0x92 | 1 << (param_1->index + 3U & 0x1f);
    task->phase = 2;
    return;
  case 6:
    set_task_phase(param_1,task,7);
    return;
  case 7:
    if (task->field_0x20 != '\0') {
      stage_order(param_1,3,0,*(ushort *)&task->field_0x1e);
    }
    stage_order(param_1,3,0,*(ushort *)&task->field_0x12);
    if (task->field_0x21 != '\0') {
      uVar5 = computer_base_cell(param_1);
      stage_order(param_1,0x17,0,uVar5);
    }
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    poVar12 = (T_object *)0x0;
    task->phase = 0xc;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      poVar12 = poVar14;
    }
    if ((poVar12 != (T_object *)0x0) && (task->field_0x23 != '\0')) {
      *(uint *)&poVar12->field_0x92 = *(uint *)&poVar12->field_0x92 | 0x200;
      return;
    }
    break;
  case 8:
    poVar12 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      poVar12 = poVar14;
    }
    if (poVar12 == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    if ((poVar12->model == 3) || (poVar12->model == 4)) {
      uVar8 = 3;
      uVar15 = 4;
      iVar11 = 0x26;
    }
    else {
      uVar8 = 1;
      uVar15 = 2;
      iVar11 = 0x25;
    }
    local_2c = (T_object *)(uint)*(byte *)(param_1->index * 0x30 + 0x9607ea + iVar11);
    iVar11 = count_idle_manned_vehicles(param_1,uVar8,uVar15);
    if (iVar11 <= (int)local_2c) {
      task->phase = 2;
      return;
    }
    iVar11 = try_take_selection(param_1,(int)task);
    if (iVar11 != 0) {
      task->phase = 9;
      param_1->command_delay = 0x14;
      return;
    }
    break;
  case 9:
    poVar12 = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      poVar12 = poVar14;
    }
    if (poVar12 == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    local_2c = (T_object *)0x0;
    if (0 < unit_type_array_vehicle[poVar12->model].seats) {
      puVar13 = (ushort *)&poVar12->field_0x7a;
      do {
        if (*puVar13 != 0) {
          poVar14 = object_by_id[*puVar13];
          poVar16 = (T_object *)0x0;
          if (((poVar14->flags2 & 1) == 0) && (poVar14->class != 0)) {
            poVar16 = poVar14;
          }
          if ((poVar16 != (T_object *)0x0) && ((poVar16->flags2 & 0x100000) == 0)) {
            poVar16->field_0x7d = poVar16->state;
            empty_unit_function(poVar16);
            poVar16->state = 0xe;
            init_object_state(poVar16);
          }
        }
        puVar13 = puVar13 + 1;
        local_2c = (T_object *)((int)local_2c + 1);
      } while ((int)local_2c < (int)unit_type_array_vehicle[poVar12->model].seats);
    }
    task->phase = 10;
    return;
  case 10:
    set_task_phase(param_1,task,0xb);
    return;
  case 0xb:
    uVar5 = computer_base_cell(param_1);
    stage_order(param_1,0x17,0,uVar5);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    task->phase = 2;
    return;
  case 0xc:
    clear_vehicle_park_marks(param_1);
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  return;
}
