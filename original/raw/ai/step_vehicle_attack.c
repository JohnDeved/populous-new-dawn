#include "../original.h"

// 004cceb0
/* Task 20 by boat or balloon */

void step_vehicle_attack(T_tribe *param_1,int param_2)

{
  undefined1 *puVar1;
  T_computer_task *task;
  T_object *poVar2;
  T_person *ppVar3;
  T_vehicle *pvVar4;
  char cVar5;
  byte bVar6;
  undefined2 uVar7;
  ushort uVar8;
  T_building *pbVar9;
  undefined3 extraout_var;
  int iVar10;
  int *piVar11;
  uint uVar12;
  undefined3 extraout_var_00;
  int iVar13;
  T_person *ppVar14;
  T_object *poVar15;
  undefined4 uVar16;
  ushort *puVar17;
  uint *puVar18;
  undefined2 local_c4;
  ushort local_c2;
  ushort local_c0;
  undefined2 local_be;
  undefined2 local_bc;
  undefined1 uStack_b8;
  undefined1 uStack_b7;
  undefined1 local_b6;
  undefined1 uStack_b5;
  struct __attribute__((packed)) { undefined4 local_b4; int local_b0; int local_ac; char local_a8; char gap_a4[3]; uint local_a4; uint local_a0; ushort * local_9c; int local_98; uint local_94; uint local_90; undefined4 local_8c; int local_88; int local_84; int local_80; uint local_7c; char local_78; char gap_74[3]; int local_74[9]; int local_50[10]; uint local_28[10]; } frame_b4;

  poVar15 = (T_object *)0x0;
  task = param_1->tasks + param_2;
  uVar8 = (ushort)task->target;
  if (((uVar8 != 0) && (poVar2 = object_by_id[uVar8], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar15 = poVar2;
  }
  task->remaining = task->remaining + 1;
  switch(task->phase) {
  case 0:
    puVar1 = &task->field_0x29;
    iVar13 = attack_keeps_driver(param_1,task);
    if (iVar13 == 0) {
      iVar13 = (int)unit_type_array_vehicle[(byte)*puVar1].seats;
    }
    else {
      iVar13 = unit_type_array_vehicle[(byte)*puVar1].seats + -1;
    }
    uVar8 = (ushort)task->requested;
    *(ushort *)&task->field_0x14 = uVar8;
    bVar6 = (byte)((longlong)(ulonglong)uVar8 / (longlong)iVar13);
    task->field_0x24 = bVar6;
    if ((int)((uint)bVar6 * iVar13) < (int)(uint)*(ushort *)&task->field_0x14) {
      task->field_0x24 = bVar6 + 1;
    }
    if ((short)param_1->vehicles_by_model[(byte)*puVar1] < (short)(ushort)(byte)task->field_0x24) {
      set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,6);
      task->phase = 0x12;
      return;
    }
    task->phase = 2;
    task->scratch = 0;
    task->remaining = 0;
    task->field_0x28 = 0;
    uVar7 = computer_base_cell(param_1);
    *(undefined2 *)&task->field_0x16 = uVar7;
    if ((*puVar1 == '\x01') && (pbVar9 = param_1->buildings, pbVar9 != (T_building *)0x0)) {
      while (pbVar9->model != 0xd) {
        pbVar9 = (T_building *)pbVar9->next_in_list;
        if (pbVar9 == (T_building *)0x0) {
          return;
        }
      }
      uVar8 = CONCAT11((char)(pbVar9->anchor_y >> 8),(char)(pbVar9->anchor_x >> 8)) & 0xfefe;
      PART(local_c4,0,1) = (char)uVar8;
      PART(local_c4,1,1) = (char)(uVar8 >> 8);
      switch((short)((int)((int)(short)pbVar9->angle + ((int)(short)pbVar9->angle >> 0x1f & 0x1ffU))
                    >> 9)) {
      case 0:
        frame_b4.local_a8 = '\x02';
        local_c4 = CONCAT11(PART(local_c4,1,1) + '\x06',(char)local_c4);
        frame_b4.local_78 = '\0';
        uVar8 = local_c4;
        break;
      case 1:
        frame_b4.local_a8 = '\0';
        local_c4 = CONCAT11(PART(local_c4,1,1),(char)local_c4 + '\x06');
        frame_b4.local_78 = '\x02';
        uVar8 = local_c4;
        break;
      case 2:
        frame_b4.local_a8 = -2;
        local_c4 = CONCAT11(PART(local_c4,1,1) + -6,(char)local_c4);
        frame_b4.local_78 = '\0';
        uVar8 = local_c4;
        break;
      case 3:
        frame_b4.local_a8 = '\x02';
        local_c4 = CONCAT11(PART(local_c4,1,1),(char)local_c4 + -6);
        frame_b4.local_78 = -2;
        uVar8 = local_c4;
      }
      local_c4 = uVar8;
      iVar13 = 0;
      *(ushort *)&task->field_0x16 = local_c4;
      while( true ) {
        local_c4 = CONCAT11(PART(local_c4,1,1) + frame_b4.local_a8,(char)local_c4 + frame_b4.local_78);
        if ((terrain_categories
             [(&game_state.cells[0].category)[((local_c4 & 0xfe) * 2 | local_c4 & 0xfe00) * 4] & 0xf
             ].kind & 2) == 0) break;
        iVar13 = iVar13 + 1;
        *(ushort *)&task->field_0x16 = local_c4;
        if (1 < iVar13) {
          return;
        }
      }
    }
    break;
  case 2:
    frame_b4.local_ac = 0;
    pvVar4 = (T_vehicle *)objects_active;
    do {
      if ((pvVar4 == (T_vehicle *)0x0) || ((int)(uint)(byte)task->field_0x24 <= frame_b4.local_ac)) {
        if ((int)(uint)(byte)task->field_0x24 <= frame_b4.local_ac) {
          iVar13 = attack_keeps_driver(param_1,task);
          if (iVar13 == 0) {
            iVar13 = (int)unit_type_array_vehicle[(byte)task->field_0x29].seats;
          }
          else {
            iVar13 = unit_type_array_vehicle[(byte)task->field_0x29].seats + -1;
          }
          if (iVar13 * frame_b4.local_ac < (int)(uint)*(ushort *)&task->field_0x14) {
            *(short *)&task->field_0x14 = (short)(iVar13 * frame_b4.local_ac);
          }
          task->phase = 3;
          task->field_0x25 = 0;
          *(undefined2 *)&task->elapsed = 0;
          return;
        }
        set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,6);
        task->phase = 0x12;
        return;
      }
      if (((pvVar4->class == 4) && (param_1->index == pvVar4->tribe)) &&
         (task->field_0x29 == pvVar4->model)) {
        frame_b4.local_8c = pvVar4->navigation_flags & 0xffff02ff;
        bVar6 = vehicle_boardable((T_object *)pvVar4);
        frame_b4.local_7c = (uint)bVar6;
        bVar6 = is_vehicle_at_home(param_1,(T_object *)pvVar4);
        if ((((PART(frame_b4.local_8c,1,1) != '\0') && (frame_b4.local_7c != 0)) || (CONCAT31(extraout_var,bVar6) != 0))
           && ((iVar13 = vehicle_task(pvVar4), iVar13 == 0 && (pvVar4->field_0xa3 == '\0')))) {
          if (pvVar4->passenger_count == 0) {
            frame_b4.local_b0 = param_2 + 1;
            assign_vehicle_to_task(pvVar4,(byte)frame_b4.local_b0);
            frame_b4.local_ac = frame_b4.local_ac + 1;
            iVar13 = attack_keeps_driver(param_1,task);
            if ((iVar13 != 0) &&
               (ppVar14 = (T_person *)
                          select_computer_person
                                    (param_1,2,2,0xffffffff,1,
                                     CONCAT13(uStack_b5,
                                              CONCAT12(local_b6,CONCAT11((char)(pvVar4->y >> 8),
                                                                         (char)(pvVar4->x >> 8)))) &
                                     0xfffffefe,4), ppVar14 != (T_person *)0x0)) {
              order_board_vehicle(ppVar14,(T_object *)pvVar4);
              assign_person_to_task(ppVar14,frame_b4.local_b0);
LAB_004cd482:
              reserve_driver(ppVar14);
            }
          }
          else {
            poVar15 = (T_object *)0x0;
            if (((pvVar4->seats[0] != 0) &&
                (poVar2 = object_by_id[pvVar4->seats[0]], (poVar2->flags2 & 1) == 0)) &&
               (poVar2->class != 0)) {
              poVar15 = poVar2;
            }
            if ((poVar15 != (T_object *)0x0) && (iVar13 = is_person_available(poVar15), iVar13 != 0))
            {
              frame_b4.local_b0 = param_2 + 1;
              assign_vehicle_to_task(pvVar4,(byte)frame_b4.local_b0);
              frame_b4.local_ac = frame_b4.local_ac + 1;
              find_vehicle_exit((T_object *)pvVar4,(ushort *)&frame_b4.local_b4);
              iVar13 = attack_keeps_driver(param_1,task);
              if (iVar13 != 0) {
                bVar6 = pvVar4->passenger_count;
                while ('\x01' < (char)bVar6) {
                  iVar13 = launch_vehicle_person(pvVar4,0,&frame_b4.local_b4);
                  if (iVar13 != 0) {
                    frame_b4.local_90 = frame_b4.local_b4;
                    local_bc = CONCAT11((char)(frame_b4.local_b4 >> 0x18),(char)(frame_b4.local_b4 >> 8));
                    uVar12 = (local_bc & 0xfe) * 2 | local_bc & 0xfe00;
                    if ((*(byte *)((int)&game_state.cells[0].flags + uVar12 * 4 + 1) & 2) != 0) {
                      building_outside_point
                                ((T_building *)
                                 object_by_id[(&game_state.cells[0].building)[uVar12 * 2] & 0x3ff],
                                 (short *)&frame_b4.local_90);
                    }
                    *(uint *)(iVar13 + 0x68) = frame_b4.local_90;
                    *(ushort *)(iVar13 + 0x68) = ((ushort)frame_b4.local_90 & 0xfe00) + 0x100;
                    *(ushort *)(iVar13 + 0x6a) = (*(ushort *)(iVar13 + 0x6a) & 0xfe00) + 0x100;
                    *(byte *)(iVar13 + 0x82) = *(byte *)(iVar13 + 0x82) & 0xf0;
                    *(undefined1 *)(iVar13 + 0x82) = 0;
                    *(uint *)(iVar13 + 0xc) = *(uint *)(iVar13 + 0xc) | 0x10;
                  }
                  bVar6 = pvVar4->passenger_count;
                }
                assign_person_to_task(object_by_id[pvVar4->seats[0]],frame_b4.local_b0);
                ppVar14 = (T_person *)object_by_id[pvVar4->seats[0]];
                goto LAB_004cd482;
              }
              bVar6 = pvVar4->passenger_count;
              while (bVar6 != 0) {
                iVar13 = launch_vehicle_person(pvVar4,0,&frame_b4.local_b4);
                if (iVar13 != 0) {
                  frame_b4.local_94 = frame_b4.local_b4;
                  local_be = CONCAT11((char)(frame_b4.local_b4 >> 0x18),(char)(frame_b4.local_b4 >> 8));
                  uVar12 = (local_be & 0xfe) * 2 | local_be & 0xfe00;
                  if ((*(byte *)((int)&game_state.cells[0].flags + uVar12 * 4 + 1) & 2) != 0) {
                    building_outside_point
                              ((T_building *)
                               object_by_id[(&game_state.cells[0].building)[uVar12 * 2] & 0x3ff],
                               (short *)&frame_b4.local_94);
                  }
                  *(uint *)(iVar13 + 0x68) = frame_b4.local_94;
                  *(ushort *)(iVar13 + 0x68) = ((ushort)frame_b4.local_94 & 0xfe00) + 0x100;
                  *(ushort *)(iVar13 + 0x6a) = (*(ushort *)(iVar13 + 0x6a) & 0xfe00) + 0x100;
                  *(byte *)(iVar13 + 0x82) = *(byte *)(iVar13 + 0x82) & 0xf0;
                  *(undefined1 *)(iVar13 + 0x82) = 0;
                  *(uint *)(iVar13 + 0xc) = *(uint *)(iVar13 + 0xc) | 0x10;
                }
                bVar6 = pvVar4->passenger_count;
              }
            }
          }
        }
      }
      pvVar4 = (T_vehicle *)pvVar4->next;
    } while( true );
  case 3:
    acquire_task_selection(param_1,(int)task,4);
    return;
  case 4:
    uVar16 = 0xffffffff;
    uVar12 = 0;
    uVar7 = computer_base_cell(param_1);
    do {
      if (6 < (byte)task->field_0x25) break;
      cVar5 = task->field_0x25 + 1;
      task->field_0x25 = cVar5;
      switch(cVar5) {
      case '\x01':
        uVar16 = 2;
        uVar12 = ((uint)task->shares[0] * (uint)*(ushort *)&task->field_0x14) / 100;
        break;
      case '\x02':
        uVar16 = 3;
        uVar12 = ((uint)task->shares[1] * (uint)*(ushort *)&task->field_0x14) / 100;
        break;
      case '\x03':
        uVar16 = 4;
        uVar12 = ((uint)task->shares[2] * (uint)*(ushort *)&task->field_0x14) / 100;
        break;
      case '\x04':
        uVar16 = 5;
        uVar12 = ((uint)task->shares[3] * (uint)*(ushort *)&task->field_0x14) / 100;
        break;
      case '\x05':
        uVar16 = 6;
        uVar12 = ((uint)task->shares[4] * (uint)*(ushort *)&task->field_0x14) / 100;
        break;
      case '\x06':
        if (((task->shares[5] != 0) &&
            (poVar15 = tribe_get_shaman(param_1), poVar15 != (T_object *)0x0)) &&
           (iVar13 = person_task(poVar15), iVar13 == 0)) {
          *(short *)&task->elapsed = (short)task->elapsed + 1;
          poVar15->flags4 = poVar15->flags4 & 0xffffffbf;
          assign_person_to_task(poVar15,param_2 + 1);
          if ((task->field_0x31 & 1) != 0) {
            poVar15->flags3 = poVar15->flags3 | 0x2000;
          }
          if ((poVar15->flags2 & 0x100000) == 0) {
            poVar15->field_0x7d = poVar15->state;
            empty_unit_function(poVar15);
            poVar15->state = 0xe;
            init_object_state(poVar15);
          }
        }
        uVar12 = 0;
        uVar16 = 7;
      }
    } while (uVar12 == 0);
    if (99 < uVar12) {
      uVar12 = 100;
    }
    if (((uVar12 != 0) &&
        (iVar13 = select_computer_people
                            (param_1,uVar16,uVar16,0xffffffff,1,
                             CONCAT13(uStack_b7,CONCAT12(uStack_b8,uVar7)),7,uVar12,selected_people)
        , iVar13 != 0)) &&
       (*(short *)&task->elapsed = (short)task->elapsed + (short)iVar13, 0 < iVar13)) {
      puVar17 = selected_people + 1;
      frame_b4.local_b0 = param_2 + 1;
      frame_b4.local_80 = iVar13;
      do {
        poVar15 = object_by_id[*puVar17];
        poVar15->flags4 = poVar15->flags4 & 0xffffffbf;
        assign_person_to_task(poVar15,frame_b4.local_b0);
        if ((task->field_0x31 & 1) != 0) {
          poVar15->flags3 = poVar15->flags3 | 0x2000;
        }
        if ((poVar15->flags2 & 0x100000) == 0) {
          poVar15->field_0x7d = poVar15->state;
          empty_unit_function(poVar15);
          poVar15->state = 0xe;
          init_object_state(poVar15);
        }
        puVar17 = puVar17 + 2;
        frame_b4.local_80 = frame_b4.local_80 + -1;
      } while (frame_b4.local_80 != 0);
    }
    if (task->field_0x25 == '\a') {
      iVar13 = (uint)*(ushort *)&task->field_0x14 - (int)(short)task->elapsed;
      if (((0 < iVar13) &&
          (iVar13 = select_computer_people
                              (param_1,0xffffffff,0xffffffff,0xffffffff,1,
                               CONCAT13(uStack_b7,CONCAT12(uStack_b8,uVar7)),7,iVar13,
                               selected_people), iVar13 != 0)) &&
         (*(short *)&task->elapsed = (short)task->elapsed + (short)iVar13, 0 < iVar13)) {
        puVar17 = selected_people + 1;
        frame_b4.local_b0 = param_2 + 1;
        frame_b4.local_84 = iVar13;
        do {
          poVar15 = object_by_id[*puVar17];
          poVar15->flags4 = poVar15->flags4 & 0xffffffbf;
          assign_person_to_task(poVar15,frame_b4.local_b0);
          if ((task->field_0x31 & 1) != 0) {
            poVar15->flags3 = poVar15->flags3 | 0x2000;
          }
          if ((poVar15->flags2 & 0x100000) == 0) {
            poVar15->field_0x7d = poVar15->state;
            empty_unit_function(poVar15);
            poVar15->state = 0xe;
            init_object_state(poVar15);
          }
          puVar17 = puVar17 + 2;
          frame_b4.local_84 = frame_b4.local_84 + -1;
        } while (frame_b4.local_84 != 0);
      }
      end_selection(param_1,(int)task);
      if ((short)task->elapsed == 0) {
        free_task_vehicles(param_1,param_2 + 1U);
        free_task_people(param_1,param_2 + 1U);
        set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,4);
        task->phase = 0x12;
        return;
      }
      param_1->command_delay = 0x14;
      iVar13 = next_protection_spell(&task->field_0x1f);
      if (iVar13 == 0) {
        task->phase = 0xb;
        task->selected = 0;
        return;
      }
      task->phase = 5;
      return;
    }
    break;
  case 5:
    set_task_phase(param_1,task,6);
    return;
  case 6:
    uVar8 = computer_base_cell(param_1);
    stage_order(param_1,3,0,uVar8);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    task->phase = 7;
    task->next_phase = 8;
    task->selected = 0;
    return;
  case 7:
    wait_for_attack_group(param_1,task,param_2,frame_b4.local_50,frame_b4.local_28,0x12,0);
    return;
  case 8:
    puVar18 = frame_b4.local_28;
    for (iVar13 = 10; iVar13 != 0; iVar13 = iVar13 + -1) {
      *puVar18 = 0;
      puVar18 = puVar18 + 1;
    }
    piVar11 = frame_b4.local_50;
    for (iVar13 = 10; iVar13 != 0; iVar13 = iVar13 + -1) {
      *piVar11 = 0;
      piVar11 = piVar11 + 1;
    }
    close_attack_group(param_1,(int)task,param_2,frame_b4.local_50,frame_b4.local_28,7,9);
    return;
  case 9:
    cast_group_protection(param_1,task,10);
    return;
  case 10:
    acquire_task_selection(param_1,(int)task,0xb);
    task->selected = 0;
    param_1->command_delay = 0x14;
    return;
  case 0xb:
    iVar13 = count_active_tasks(param_1);
    task->selected = task->selected + iVar13;
    iVar13 = board_attack_vehicles(param_1,param_2,(uint)(byte)task->field_0x29);
    if (iVar13 == 0) {
      task->phase = 0xc;
      return;
    }
    if (*(short *)((int)&task->elapsed + 2) == -1) {
      task->phase = 0xf;
      return;
    }
    task->phase = 0xd;
    return;
  case 0xc:
    iVar13 = count_active_tasks(param_1);
    task->selected = task->selected + iVar13;
    iVar13 = wait_for_boarding(param_1,(int)task,param_2,task->selected,0xb);
    if (iVar13 != 0) {
      if (*(short *)((int)&task->elapsed + 2) == -1) {
        task->phase = 0xf;
        return;
      }
      task->phase = 0xd;
      return;
    }
    break;
  case 0xd:
    iVar13 = vehicle_cells_around
                       (frame_b4.local_74,*(undefined2 *)((int)&task->elapsed + 2),task->field_0x29);
    if (iVar13 == 0) {
      *(undefined2 *)((int)&task->elapsed + 2) = 0xffff;
      task->phase = 0xf;
      return;
    }
    iVar13 = 0;
    pvVar4 = (T_vehicle *)objects_active;
    do {
      if (pvVar4 == (T_vehicle *)0x0) {
        *(undefined2 *)((int)&task->elapsed + 2) = 0xffff;
        task->phase = 0xe;
        task->selected = 0;
        return;
      }
      if (((pvVar4->class == 4) && (param_1->index == pvVar4->tribe)) &&
         (iVar10 = is_vehicle_in_task(pvVar4,param_2 + 1), iVar10 != 0)) {
        ppVar14 = (T_person *)0x0;
        if (((pvVar4->seats[0] != 0) &&
            (ppVar3 = (T_person *)object_by_id[pvVar4->seats[0]], (ppVar3->flags2 & 1) == 0)) &&
           (ppVar3->class != 0)) {
          ppVar14 = ppVar3;
        }
        if (ppVar14 != (T_person *)0x0) {
          piVar11 = frame_b4.local_74 + iVar13;
          local_c0 = (ushort)*piVar11 & 0xfefe;
          iVar13 = iVar13 + 1;
          frame_b4.local_b4 = CONCAT22(((local_c0 >> 8) + 1) * 0x100,(((ushort)*piVar11 & 0xfe) + 1) * 0x100)
          ;
          order_walk_to(ppVar14,&frame_b4.local_b4);
          if (iVar13 < 9) {
            piVar11 = frame_b4.local_74 + iVar13;
            do {
              if (*piVar11 != -1) break;
              piVar11 = piVar11 + 1;
              iVar13 = iVar13 + 1;
            } while (piVar11 < frame_b4.local_50);
          }
          if (iVar13 == 9) {
            iVar13 = 0;
          }
        }
      }
      pvVar4 = (T_vehicle *)pvVar4->next;
    } while( true );
  case 0xe:
    iVar13 = count_active_tasks(param_1);
    frame_b4.local_98 = 1;
    task->selected = task->selected + iVar13;
    for (pvVar4 = (T_vehicle *)objects_active; pvVar4 != (T_vehicle *)0x0;
        pvVar4 = (T_vehicle *)pvVar4->next) {
      if (((pvVar4->class == 4) && (param_1->index == pvVar4->tribe)) &&
         (iVar13 = is_vehicle_in_task(pvVar4,param_2 + 1), iVar13 != 0)) {
        poVar15 = (T_object *)0x0;
        if (((pvVar4->seats[0] != 0) &&
            (poVar2 = object_by_id[pvVar4->seats[0]], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar15 = poVar2;
        }
        if ((poVar15 != (T_object *)0x0) && ((person_state_types[poVar15->state].flags & 8) == 0)) {
          frame_b4.local_98 = 0;
        }
      }
    }
    if ((frame_b4.local_98 != 0) || (0x708 < task->selected)) {
      if ((task->field_0x2a != '\0') &&
         (pvVar4 = (T_vehicle *)objects_active, task->field_0x29 == '\x03')) {
        for (; pvVar4 != (T_vehicle *)0x0; pvVar4 = (T_vehicle *)pvVar4->next) {
          if (((pvVar4->class == 4) && (param_1->index == pvVar4->tribe)) &&
             (iVar13 = is_vehicle_in_task(pvVar4,param_2 + 1), iVar13 != 0)) {
            find_vehicle_exit((T_object *)pvVar4,(ushort *)&frame_b4.local_b4);
            iVar13 = attack_keeps_driver(param_1,task);
            if (iVar13 == 0) {
              bVar6 = pvVar4->passenger_count;
              while (bVar6 != 0) {
                launch_vehicle_person(pvVar4,0,&frame_b4.local_b4);
                bVar6 = pvVar4->passenger_count;
              }
            }
            else {
              frame_b4.local_88 = 0xc;
              frame_b4.local_9c = pvVar4->seats;
              do {
                poVar15 = (T_object *)0x0;
                if (((*frame_b4.local_9c != 0) &&
                    (poVar2 = object_by_id[*frame_b4.local_9c], (poVar2->flags2 & 1) == 0)) &&
                   (poVar2->class != 0)) {
                  poVar15 = poVar2;
                }
                if ((poVar15 != (T_object *)0x0) &&
                   (iVar13 = is_reserved_driver(poVar15), iVar13 == 0)) {
                  launch_vehicle_person(pvVar4,poVar15,&frame_b4.local_b4);
                  poVar15->flags3 = poVar15->flags3 | 0x2000;
                }
                frame_b4.local_9c = frame_b4.local_9c + 1;
                frame_b4.local_88 = frame_b4.local_88 + -1;
              } while (frame_b4.local_88 != 0);
              frame_b4.local_88 = 0;
            }
          }
        }
      }
      task->phase = 0xf;
      return;
    }
    break;
  case 0xf:
    acquire_task_selection(param_1,(int)task,0x10);
    return;
  case 0x10:
    order_attack_group(param_1,param_2 + 1,*(ushort *)&task->field_0x10,(uint)(byte)task->field_0x1e
                       ,(uint)task->travel);
    release_selection(param_1,(int)task);
    task->phase = 0x11;
    return;
  case 0x11:
    puVar18 = frame_b4.local_28;
    for (iVar13 = 10; iVar13 != 0; iVar13 = iVar13 + -1) {
      *puVar18 = 0;
      puVar18 = puVar18 + 1;
    }
    piVar11 = frame_b4.local_50;
    for (iVar13 = 10; iVar13 != 0; iVar13 = iVar13 + -1) {
      *piVar11 = 0;
      piVar11 = piVar11 + 1;
    }
    collect_nearby_targets(param_1,*(undefined2 *)&task->field_0x10,frame_b4.local_28,frame_b4.local_50,10,7);
    iVar13 = control_attack_group(param_1,(int)task,param_2 + 1U,(int *)frame_b4.local_28,frame_b4.local_50,poVar15);
    if (iVar13 == 0) {
      set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,0x33);
      task->phase = 0x12;
      return;
    }
    if ((frame_b4.local_28[0] == 0) && (frame_b4.local_50[0] == 0)) {
      uVar12 = game_state.random * 0x24a1 + 0x24df;
      frame_b4.local_a0 = uVar12 >> 0xd | uVar12 * 0x80000;
      PART(local_c4,0,1) = (char)*(undefined2 *)&task->field_0x1a;
      PART(local_c4,1,1) = (char)((ushort)*(undefined2 *)&task->field_0x1a >> 8);
      uVar12 = frame_b4.local_a0 * 0x24a1 + 0x24df;
      frame_b4.local_a4 = uVar12 >> 0xd | uVar12 * 0x80000;
      local_c4 = CONCAT11(PART(local_c4,1,1) + (char)((ulonglong)frame_b4.local_a4 % 0x1c) + -0xe,
                          (char)local_c4 + (char)((ulonglong)frame_b4.local_a0 % 0x1c) + -0xe);
      game_state.random = frame_b4.local_a4;
      *(ushort *)&task->field_0x10 = local_c4;
      task->field_0x2e = task->field_0x2e + '\x01';
    }
    if ((((task->extra <= task->scratch) || (0x20 < (byte)task->field_0x2e)) ||
        (iVar13 < (int)((uint)(byte)task->field_0x2b * task->requested) / 100)) ||
       ((task->field_0x2c != '\0' && ((param_1->computer_flags & 4) != 0)))) {
      uVar8 = computer_base_cell(param_1);
      local_c2 = uVar8 & 0xfffe;
      ppVar14 = param_1->people;
      frame_b4.local_b4 = CONCAT22(uVar8,local_c2 << 8) & 0xfe00ffff;
      for (; ppVar14 != (T_person *)0x0; ppVar14 = (T_person *)ppVar14->next_in_list) {
        bVar6 = is_person_in_task((T_building *)ppVar14,param_2 + 1U);
        if (CONCAT31(extraout_var_00,bVar6) != 0) {
          order_walk_to(ppVar14,&frame_b4.local_b4);
        }
      }
      set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,0x34);
      task->phase = 0x12;
      return;
    }
    break;
  case 0x12:
    free_task_people(param_1,param_2 + 1U);
    for (pvVar4 = (T_vehicle *)objects_active; pvVar4 != (T_vehicle *)0x0;
        pvVar4 = (T_vehicle *)pvVar4->next) {
      if (((pvVar4->class == 4) && (param_1->index == pvVar4->tribe)) &&
         (iVar13 = is_vehicle_in_task(pvVar4,param_2 + 1U), iVar13 != 0)) {
        assign_vehicle_to_task(pvVar4,0);
      }
    }
    iVar13 = get_attack_result(param_1,(uint)*(ushort *)&task->field_0x18);
    if (iVar13 == 0) {
      set_attack_result(param_1,(uint)*(ushort *)&task->field_0x18,5);
    }
    end_selection(param_1,(int)task);
    free_task(task);
  }
  return;
}
