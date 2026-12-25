#include "../original.h"

// 004cb400
/* Computer task: attack */

void step_attack_task(T_tribe *param_3,int param_4)

{
  T_computer_task *task;
  short sVar1;
  bool bVar2;
  T_person *ppVar3;
  byte bVar4;
  byte bVar5;
  char cVar6;
  undefined2 uVar7;
  ushort uVar8;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  T_object *poVar9;
  undefined3 extraout_var_01;
  undefined3 extraout_var_02;
  int extraout_EAX;
  undefined3 extraout_var_03;
  int extraout_EAX_00;
  undefined3 extraout_var_04;
  undefined3 extraout_var_05;
  undefined3 extraout_var_06;
  uint uVar10;
  uint uVar11;
  undefined3 extraout_var_07;
  T_building *object;
  undefined3 extraout_var_08;
  undefined3 extraout_var_09;
  undefined3 extraout_var_10;
  undefined3 extraout_var_11;
  T_person *ppVar12;
  uint uVar13;
  undefined3 extraout_var_12;
  int iVar14;
  undefined3 extraout_var_13;
  int iVar15;
  undefined2 extraout_var_14;
  undefined2 extraout_var_15;
  undefined2 extraout_var_16;
  T_person *ppVar16;
  undefined4 uVar17;
  ushort *puVar18;
  uint *puVar19;
  int *piVar20;
  byte local_bd;
  undefined4 local_bc;
  ushort local_b8;
  ushort local_b4;
  undefined4 local_b2;
  undefined2 local_ae;
  undefined4 local_ac;
  undefined2 local_a4;
  byte bStack_a2;
  byte bStack_a1;
  struct __attribute__((packed)) { ushort local_a0; undefined2 uStack_9e; T_object * local_9c; uint local_98; int local_94; uint local_90; int local_8c; undefined4 local_88; undefined4 local_84; T_person * local_80; int local_7c; byte * local_78; uint local_74; uint local_70; T_person * local_6c; int local_68; int local_64; int local_60; int local_5c; int local_58; int local_54; uint local_50[10]; int local_28[10]; } frame_a0;

  uVar7 = 0;
  task = param_3->tasks + param_4;
  if (task->travel != 0) {
    step_vehicle_attack(param_3,param_4);
    return;
  }
  frame_a0.local_9c = (T_object *)0x0;
  uVar8 = (ushort)task->target;
  if (((uVar8 != 0) && (poVar9 = object_by_id[uVar8], (poVar9->flags2 & 1) == 0)) &&
     (poVar9->class != 0)) {
    frame_a0.local_9c = poVar9;
  }
  if ((5 < task->phase) && (ppVar12 = param_3->people, ppVar12 != (T_person *)0x0)) {
    frame_a0.local_90 = param_4 + 1;
LAB_004cb498:
    bVar4 = is_person_in_task((T_building *)ppVar12,frame_a0.local_90);
    uVar7 = extraout_var_14;
    if ((CONCAT31(extraout_var,bVar4) == 0) || (ppVar12->state != 0x17)) goto LAB_004cb4b0;
    ppVar16 = param_3->people;
    frame_a0.local_80 = (T_person *)0x0;
    frame_a0.local_6c = (T_person *)0x0;
    for (; ppVar16 != (T_person *)0x0; ppVar16 = (T_person *)ppVar16->next_in_list) {
      bVar4 = is_person_in_task((T_building *)ppVar16,frame_a0.local_90);
      ppVar3 = frame_a0.local_80;
      if (((CONCAT31(extraout_var_00,bVar4) != 0) && (ppVar3 = ppVar16, ppVar16->model != 4)) &&
         (ppVar3 = frame_a0.local_80, ppVar16->model == 7)) {
        frame_a0.local_6c = ppVar16;
      }
      frame_a0.local_80 = ppVar3;
      uVar7 = extraout_var_15;
    }
    if ((frame_a0.local_80 != (T_person *)0x0) || (frame_a0.local_6c != (T_person *)0x0)) {
      ppVar16 = frame_a0.local_80;
      if (frame_a0.local_80 == (T_person *)0x0) {
        ppVar16 = frame_a0.local_6c;
      }
      bVar4 = (byte)(ppVar12->x >> 8);
      bStack_a2 = bVar4 & 0xfe;
      bVar5 = (byte)(ppVar12->y >> 8);
      bStack_a1 = bVar5 & 0xfe;
      order_attack_area(ppVar16,CONCAT11(bVar5,bVar4) & 0xfefe);
      ppVar16->flags3 = ppVar16->flags3 | 2;
      uVar7 = extraout_var_16;
    }
  }
LAB_004cb549:
  task->remaining = task->remaining + 1;
  switch(task->phase) {
  case 0:
    task->scratch = 0;
    *(undefined2 *)&task->elapsed = 0;
    task->remaining = 0;
    task->field_0x25 = 0;
    task->phase = 2;
  case 2:
    acquire_task_selection(param_3,(int)task,3);
    break;
  case 3:
    uVar17 = 0xffffffff;
    iVar15 = 0;
    uVar7 = computer_base_cell(param_3);
    do {
      if (6 < (byte)task->field_0x25) break;
      cVar6 = task->field_0x25 + 1;
      task->field_0x25 = cVar6;
      switch(cVar6) {
      case '\x01':
        uVar17 = 2;
        iVar15 = (int)((uint)task->shares[0] * task->requested) / 100;
        break;
      case '\x02':
        uVar17 = 3;
        iVar15 = (int)((uint)task->shares[1] * task->requested) / 100;
        break;
      case '\x03':
        uVar17 = 4;
        iVar15 = (int)((uint)task->shares[2] * task->requested) / 100;
        break;
      case '\x04':
        uVar17 = 5;
        iVar15 = (int)((uint)task->shares[3] * task->requested) / 100;
        break;
      case '\x05':
        uVar17 = 6;
        iVar15 = (int)((uint)task->shares[4] * task->requested) / 100;
        break;
      case '\x06':
        if (((task->shares[5] != 0) && (poVar9 = tribe_get_shaman(param_3), poVar9 != (T_object *)0x0)
            ) && (iVar15 = person_task(poVar9), iVar15 == 0)) {
          *(short *)&task->elapsed = (short)task->elapsed + 1;
          poVar9->flags4 = poVar9->flags4 & 0xffffffbf;
          if ((poVar9->flags2 & 0x100000) == 0) {
            poVar9->field_0x7d = poVar9->state;
            empty_unit_function(poVar9);
            poVar9->state = 0xe;
            init_object_state(poVar9);
          }
        }
        iVar15 = 0;
        uVar17 = 7;
      }
    } while (iVar15 == 0);
    if (99 < iVar15) {
      iVar15 = 100;
    }
    if (((0 < iVar15) &&
        (iVar15 = select_computer_people
                            (param_3,uVar17,uVar17,0xffffffff,1,
                             CONCAT13(bStack_a1,CONCAT12(bStack_a2,uVar7)),7,iVar15,selected_people)
        , iVar15 != 0)) &&
       (*(short *)&task->elapsed = (short)task->elapsed + (short)iVar15, 0 < iVar15)) {
      puVar18 = selected_people + 1;
      frame_a0.local_54 = iVar15;
      do {
        poVar9 = object_by_id[*puVar18];
        poVar9->flags4 = poVar9->flags4 & 0xffffffbf;
        if ((poVar9->flags2 & 0x100000) == 0) {
          poVar9->field_0x7d = poVar9->state;
          empty_unit_function(poVar9);
          poVar9->state = 0xe;
          init_object_state(poVar9);
        }
        puVar18 = puVar18 + 2;
        frame_a0.local_54 = frame_a0.local_54 + -1;
      } while (frame_a0.local_54 != 0);
    }
    if (task->field_0x25 == '\a') {
      iVar15 = task->requested - (int)(short)task->elapsed;
      if (((0 < iVar15) &&
          (iVar15 = select_computer_people
                              (param_3,0xffffffff,0xffffffff,0xffffffff,1,
                               CONCAT13(bStack_a1,CONCAT12(bStack_a2,uVar7)),7,iVar15,
                               selected_people), iVar15 != 0)) &&
         (*(short *)&task->elapsed = (short)task->elapsed + (short)iVar15, 0 < iVar15)) {
        puVar18 = selected_people + 1;
        frame_a0.local_58 = iVar15;
        do {
          poVar9 = object_by_id[*puVar18];
          if ((poVar9->flags2 & 0x100000) == 0) {
            poVar9->field_0x7d = poVar9->state;
            empty_unit_function(poVar9);
            poVar9->state = 0xe;
            init_object_state(poVar9);
          }
          poVar9->flags4 = poVar9->flags4 & 0xffffffbf;
          puVar18 = puVar18 + 2;
          frame_a0.local_58 = frame_a0.local_58 + -1;
        } while (frame_a0.local_58 != 0);
      }
      if ((short)task->elapsed == 0) {
        set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,4);
        task->phase = 0x17;
        return;
      }
      task->phase = 4;
      param_3->command_delay = 0x14;
      bVar4 = task->field_0x31;
      for (ppVar12 = param_3->people; ppVar12 != (T_person *)0x0;
          ppVar12 = (T_person *)ppVar12->next_in_list) {
        if (ppVar12->state == 0xe) {
          assign_person_to_task(ppVar12,param_4 + 1);
          ppVar12->flags3 = ppVar12->flags3 | (uint)(((bVar4 & 1) == 0) - 1 & 0x2000);
        }
      }
      if ((task->field_0x31 & 2) != 0) {
        task->phase = 7;
        return;
      }
    }
    break;
  case 4:
    set_task_phase(param_3,task,5);
    return;
  case 5:
    uVar8 = computer_base_cell(param_3);
    stage_order(param_3,3,0,uVar8);
    release_selection(param_3,(int)task);
    commit_person_orders(param_3,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_3,0xe);
    task->phase = 6;
    task->next_phase = 0x12;
    task->selected = 0;
    return;
  case 6:
    wait_for_attack_group(param_3,task,param_4,frame_a0.local_28,frame_a0.local_50,0x17,1);
    return;
  case 7:
    sVar1 = *(short *)((int)&task->elapsed + 2);
    if (sVar1 == -1) {
      iVar15 = spell_before_leaving(&task->field_0x1f);
      if ((iVar15 != 0) && (task->field_0x2f != -1)) {
        task->phase = 0x15;
        task->next_phase = 7;
        return;
      }
      acquire_task_selection(param_3,(int)task,9);
      return;
    }
    if (task->field_0x2d == '\x03') {
      acquire_task_selection(param_3,(int)task,0xf);
      return;
    }
    if (task->field_0x2d == '\x01') {
      *(short *)&task->field_0x1c = sVar1;
      acquire_task_selection(param_3,(int)task,9);
      return;
    }
    acquire_task_selection(param_3,(int)task,8);
    return;
  case 8:
    ppVar12 = param_3->people;
    if (ppVar12 != (T_person *)0x0) {
      do {
        bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
        if ((CONCAT31(extraout_var_01,bVar4) != 0) && ((ppVar12->flags2 & 0x100000) == 0)) {
          ppVar12->previous_state = ppVar12->state;
          empty_unit_function(ppVar12);
          ppVar12->state = 0xe;
          init_object_state((T_object *)ppVar12);
        }
        ppVar12 = (T_person *)ppVar12->next_in_list;
      } while (ppVar12 != (T_person *)0x0);
    }
    stage_order(param_3,3,0,*(ushort *)((int)&task->elapsed + 2));
    task->selected = 0;
    task->phase = 6;
    task->next_phase = 7;
    *(undefined2 *)((int)&task->elapsed + 2) = 0xffff;
    release_selection(param_3,(int)task);
    commit_person_orders(param_3,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_3,0xe);
    return;
  case 9:
    uVar7 = 0;
    if ((task->field_0x2d == '\0') || (task->field_0x2d == '\x01')) {
      ppVar12 = param_3->people;
      if (ppVar12 != (T_person *)0x0) {
        do {
          bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
          iVar15 = CONCAT31(extraout_var_03,bVar4);
          if ((iVar15 != 0) && ((ppVar12->flags2 & 0x100000) == 0)) {
            ppVar12->previous_state = ppVar12->state;
            empty_unit_function(ppVar12);
            ppVar12->state = 0xe;
            init_object_state((T_object *)ppVar12);
            iVar15 = extraout_EAX_00;
          }
          uVar7 = (undefined2)((uint)iVar15 >> 0x10);
          ppVar12 = (T_person *)ppVar12->next_in_list;
        } while (ppVar12 != (T_person *)0x0);
      }
      if (((frame_a0.local_9c == (T_object *)0x0) || (frame_a0.local_9c->class != 1)) || (frame_a0.local_9c->model != 7)) {
        uVar8 = *(ushort *)((int)&task->elapsed + 2);
        if (uVar8 != 0xffff) {
          stage_order(param_3,3,0,uVar8);
          *(undefined2 *)((int)&task->elapsed + 2) = 0xffff;
        }
        stage_order(param_3,3,0,*(ushort *)&task->field_0x10);
        task->selected = 0;
        task->phase = 10;
      }
      else {
        stage_order(param_3,0x1c,CONCAT22(uVar7,frame_a0.local_9c->id),0);
        task->phase = 0x11;
      }
      release_selection(param_3,(int)task);
      commit_person_orders(param_3,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(param_3,0xe);
      return;
    }
    if (((frame_a0.local_9c != (T_object *)0x0) && (frame_a0.local_9c->class == 1)) && (frame_a0.local_9c->model == 7)) {
      ppVar12 = param_3->people;
      if (ppVar12 != (T_person *)0x0) {
        do {
          bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
          iVar15 = CONCAT31(extraout_var_02,bVar4);
          if ((iVar15 != 0) && ((ppVar12->flags2 & 0x100000) == 0)) {
            ppVar12->previous_state = ppVar12->state;
            empty_unit_function(ppVar12);
            ppVar12->state = 0xe;
            init_object_state((T_object *)ppVar12);
            iVar15 = extraout_EAX;
          }
          uVar7 = (undefined2)((uint)iVar15 >> 0x10);
          ppVar12 = (T_person *)ppVar12->next_in_list;
        } while (ppVar12 != (T_person *)0x0);
      }
      stage_order(param_3,0x1c,CONCAT22(uVar7,frame_a0.local_9c->id),0);
      task->phase = 0x11;
      return;
    }
    task->phase = 0xf;
    return;
  case 10:
    bVar2 = true;
    frame_a0.local_94 = 0;
    frame_a0.local_60 = 1;
    frame_a0.local_64 = 0;
    iVar15 = count_active_tasks(param_3);
    task->selected = task->selected + iVar15;
    uVar13 = (uint)game_state.computer_attributes[param_3->index][0x27];
    if (uVar13 == 0) {
      uVar13 = 0x14;
    }
    frame_a0.local_5c = uVar13 * uVar13;
    ppVar12 = param_3->people;
    if (ppVar12 != (T_person *)0x0) {
      frame_a0.local_90 = param_4 + 1;
LAB_004cbc20:
      bVar4 = is_person_in_task((T_building *)ppVar12,frame_a0.local_90);
      if (CONCAT31(extraout_var_04,bVar4) == 0) goto LAB_004cbe43;
      if ((bVar2) && ((task->remaining & 3) == 0)) {
        puVar19 = frame_a0.local_50;
        for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
          *puVar19 = 0;
          puVar19 = puVar19 + 1;
        }
        piVar20 = frame_a0.local_28;
        for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
          *piVar20 = 0;
          piVar20 = piVar20 + 1;
        }
        bVar2 = false;
        collect_nearby_targets
                  (param_3,CONCAT22(local_a4,CONCAT11((char)(ppVar12->y >> 8),
                                                      (char)(ppVar12->x >> 8))) & 0xfffffefe,
                   frame_a0.local_50,frame_a0.local_28,10,7);
        aim_attack_at_building(task,frame_a0.local_50);
      }
      if (((ppVar12->state == 0x19) || (ppVar12->state == 0x1d)) ||
         ((ppVar12->flags2 & 0x80000) != 0)) {
        task->phase = 0xf;
        return;
      }
      iVar15 = is_route_blocked(ppVar12);
      if (iVar15 != 0) {
        assign_person_to_task(ppVar12,0);
        clear_person_orders(ppVar12);
        cancel_obstacle_steering((T_object *)ppVar12);
        if ((ppVar12->flags2 & 0x100000) == 0) {
          ppVar12->previous_state = ppVar12->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar4 = ppVar12->model;
LAB_004cbd29:
            local_bd = person_types[bVar4].default_state;
          }
          else {
            bVar4 = ppVar12->model;
            if (bVar4 != 7) goto LAB_004cbd29;
            local_bd = 0x27;
          }
          empty_unit_function(ppVar12);
          ppVar12->state = local_bd;
          init_object_state((T_object *)ppVar12);
        }
        PART(frame_a0.local_84,0,2) = ppVar12->x;
        PART(frame_a0.local_84,2,2) = ppVar12->y;
        uVar8 = CONCAT11((char)((ushort)PART(frame_a0.local_84,2,2) >> 8),
                         (char)((ushort)(undefined2)frame_a0.local_84 >> 8));
        local_ac = (uint)uVar8 << 0x10;
        uVar13 = (uVar8 & 0xfe) * 2 | uVar8 & 0xfe00;
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar13 * 4 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar13 * 2] & 0x3ff],
                     (short *)&frame_a0.local_84);
        }
        frame_a0.local_64 = 1;
        ppVar12->anchor_x = (undefined2)frame_a0.local_84;
        ppVar12->anchor_y = PART(frame_a0.local_84,2,2);
        ppVar12->anchor_x = ((ushort)frame_a0.local_84 & 0xfe00) + 0x100;
        ppVar12->anchor_y = (ppVar12->anchor_y & 0xfe00) + 0x100;
        ppVar12->resting_slot = ppVar12->resting_slot & 0xf0;
        ppVar12->resting_slot = 0;
        goto LAB_004cbe43;
      }
      frame_a0.local_60 = 0;
      local_ac = CONCAT31(((B3 *)((uint8_t *)&(local_ac) + 1))->v,(char)(ppVar12->x >> 8)) & 0xfffffffe;
      local_ac = CONCAT22(PART(local_ac,2,2),CONCAT11((char)(ppVar12->y >> 8),(undefined1)local_ac)) &
                 0xfffffeff;
      frame_a0.uStack_9e = (undefined2)local_ac;
      iVar15 = cell_distance_squared(*(undefined2 *)&task->field_0x10,local_ac);
      if (frame_a0.local_5c < iVar15) goto LAB_004cbe43;
      *(undefined2 *)&task->field_0x12 = frame_a0.uStack_9e;
      for (ppVar16 = param_3->people; ppVar16 != (T_person *)0x0;
          ppVar16 = (T_person *)ppVar16->next_in_list) {
        bVar4 = is_person_in_task((T_building *)ppVar16,frame_a0.local_90);
        if (CONCAT31(extraout_var_05,bVar4) != 0) {
          clear_person_orders(ppVar16);
          if ((ppVar16->flags2 & 0x100000) == 0) {
            ppVar16->previous_state = ppVar16->state;
            empty_unit_function(ppVar16);
            ppVar16->state = 0x13;
            init_object_state((T_object *)ppVar16);
          }
          PART(frame_a0.local_88,0,2) = ppVar12->x;
          PART(frame_a0.local_88,2,2) = ppVar12->y;
          local_ae = CONCAT11((char)((ushort)PART(frame_a0.local_88,2,2) >> 8),
                              (char)((ushort)(undefined2)frame_a0.local_88 >> 8));
          uVar13 = (local_ae & 0xfe) * 2 | local_ae & 0xfe00;
          if ((*(byte *)((int)&game_state.cells[0].flags + uVar13 * 4 + 1) & 2) != 0) {
            building_outside_point
                      ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar13 * 2] & 0x3ff]
                       ,(short *)&frame_a0.local_88);
          }
          ppVar16->anchor_x = (undefined2)frame_a0.local_88;
          ppVar16->anchor_y = PART(frame_a0.local_88,2,2);
          ppVar16->anchor_x = ((ushort)frame_a0.local_88 & 0xfe00) + 0x100;
          ppVar16->anchor_y = (ppVar16->anchor_y & 0xfe00) + 0x100;
          ppVar16->resting_slot = ppVar16->resting_slot & 0xf0;
          ppVar16->resting_slot = 0;
        }
      }
      frame_a0.local_94 = 1;
    }
LAB_004cbe4e:
    if (frame_a0.local_60 != 0) {
      if (frame_a0.local_64 == 1) {
        set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,7);
        task->phase = 0x17;
        return;
      }
      set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,0x33);
      task->phase = 0x17;
      return;
    }
    if (frame_a0.local_94 != 0) {
      task->phase = 0xb;
    }
    if (0x708 < task->selected) {
      task->phase = 0xb;
      return;
    }
    break;
  case 0xb:
    acquire_task_selection(param_3,(int)task,0xc);
    return;
  case 0xc:
    ppVar12 = param_3->people;
    if (ppVar12 != (T_person *)0x0) {
      do {
        bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
        if ((CONCAT31(extraout_var_06,bVar4) != 0) && ((ppVar12->flags2 & 0x100000) == 0)) {
          ppVar12->previous_state = ppVar12->state;
          empty_unit_function(ppVar12);
          ppVar12->state = 0xe;
          init_object_state((T_object *)ppVar12);
        }
        ppVar12 = (T_person *)ppVar12->next_in_list;
      } while (ppVar12 != (T_person *)0x0);
    }
    stage_order(param_3,3,0,*(ushort *)&task->field_0x12);
    release_selection(param_3,(int)task);
    commit_person_orders(param_3,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_3,0xe);
    task->selected = 0;
    task->phase = 6;
    task->next_phase = 0xe;
    return;
  case 0xd:
    cast_group_protection(param_3,task,task->next_phase);
    return;
  case 0xe:
    acquire_task_selection(param_3,(int)task,0xf);
    return;
  case 0xf:
    order_attack_group(param_3,param_4 + 1,*(ushort *)&task->field_0x10,(uint)(byte)task->field_0x1e
                       ,(uint)task->travel);
    release_selection(param_3,(int)task);
    task->phase = 0x10;
    return;
  case 0x10:
    puVar19 = frame_a0.local_50;
    for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
      *puVar19 = 0;
      puVar19 = puVar19 + 1;
    }
    piVar20 = frame_a0.local_28;
    for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
      *piVar20 = 0;
      piVar20 = piVar20 + 1;
    }
    collect_nearby_targets
              (param_3,CONCAT22(uVar7,*(undefined2 *)&task->field_0x10),frame_a0.local_50,frame_a0.local_28,10,7);
    iVar15 = control_attack_group(param_3,(int)task,param_4 + 1U,(int *)frame_a0.local_50,frame_a0.local_28,frame_a0.local_9c);
    if (iVar15 == 0) {
      set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,0x33);
      task->phase = 0x17;
      return;
    }
    if ((frame_a0.local_50[0] == 0) && (frame_a0.local_28[0] == 0)) {
      uVar10 = game_state.random * 0x24a1 + 0x24df;
      uVar13 = uVar10 >> 0xd;
      frame_a0.local_70 = uVar13 | uVar10 * 0x80000;
      PART(local_bc,0,1) = (char)*(undefined2 *)&task->field_0x1a;
      uVar11 = frame_a0.local_70 * 0x24a1 + 0x24df;
      uVar10 = uVar11 >> 0xd;
      frame_a0.local_74 = uVar10 | uVar11 * 0x80000;
      PART(local_bc,1,1) = (char)((ushort)*(undefined2 *)&task->field_0x1a >> 8);
      PART(local_bc,0,2) =
           CONCAT11(PART(local_bc,1,1) + (((byte)uVar10 & 0x3f) - 0x20),
                    (char)local_bc + (((byte)uVar13 & 0x3f) - 0x20));
      game_state.random = frame_a0.local_74;
      *(undefined2 *)&task->field_0x10 = (undefined2)local_bc;
      task->field_0x2e = task->field_0x2e + '\x01';
    }
    if ((((task->extra <= task->scratch) || (0x20 < (byte)task->field_0x2e)) ||
        (iVar15 < (int)((uint)(byte)task->field_0x2b * task->requested) / 100)) ||
       ((task->field_0x2c != '\0' && ((param_3->computer_flags & 4) != 0)))) {
      uVar8 = computer_base_cell(param_3);
      local_b4 = uVar8 & 0xfffe;
      ppVar12 = param_3->people;
      frame_a0.local_98 = CONCAT22(uVar8,local_b4 << 8) & 0xfe00ffff;
      for (; ppVar12 != (T_person *)0x0; ppVar12 = (T_person *)ppVar12->next_in_list) {
        bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1U);
        if (CONCAT31(extraout_var_07,bVar4) != 0) {
          order_walk_to(ppVar12,&frame_a0.local_98);
        }
      }
      task->selected = 0;
      task->phase = 6;
      set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,0x34);
      task->next_phase = 0x17;
      return;
    }
    break;
  case 0x11:
    frame_a0.local_94 = 1;
    if (frame_a0.local_9c != (T_object *)0x0) {
      if (*(short *)&frame_a0.local_9c->field_0x9f == 0) {
        ppVar12 = param_3->people;
        if (ppVar12 != (T_person *)0x0) {
          frame_a0.local_90 = param_4 + 1;
          do {
            bVar4 = is_person_in_task((T_building *)ppVar12,frame_a0.local_90);
            if ((CONCAT31(extraout_var_09,bVar4) != 0) && ((ppVar12->flags2 & 1) == 0)) {
              if ((person_state_types[ppVar12->state].flags & 8) == 0) {
                frame_a0.local_94 = 0;
              }
              if (ppVar12->model == 7) {
                uVar13 = next_attack_spell((int)&task->field_0x1f,(T_object *)ppVar12);
                if (uVar13 == 0) {
                  uVar8 = computer_base_cell(param_3);
                  frame_a0.local_98 = CONCAT22(uVar8,(uVar8 & 0xfe) << 8) & 0xfe00ffff;
                  order_walk_to(ppVar12,&frame_a0.local_98);
                  assign_person_to_task(ppVar12,0);
                }
                else {
                  cVar6 = spell_payment_type(uVar13,(int)param_3->index);
                  if ((CONCAT31(extraout_var_10,cVar6) == 3) ||
                     (spell_table[uVar13].cost <= param_3->mana)) {
                    iVar15 = can_shaman_cast((T_object *)ppVar12);
                    if ((iVar15 != 0) && ((task->remaining & 7) == 0)) {
                      local_b2 = CONCAT31(((B3 *)((uint8_t *)&(local_b2) + 1))->v,(char)(frame_a0.local_9c->x >> 8)) & 0xfffffffe;
                      local_b2 = CONCAT22(PART(local_b2,2,2),
                                          CONCAT11((char)(frame_a0.local_9c->y >> 8),(undefined1)local_b2)) &
                                 0xfffffeff;
                      iVar15 = computer_spell_in_range((T_object *)ppVar12,local_b2,uVar13);
                      if (((iVar15 != 0) &&
                          (iVar15 = computer_spell_allowed((T_object *)ppVar12,uVar13), iVar15 != 0))
                         && (iVar15 = choose_spell_target(param_3,uVar13,local_b2,&frame_a0.local_a0,frame_a0.local_9c
                                                         ), iVar15 != 0)) {
                        cast_computer_spell(param_3,uVar13,frame_a0.local_a0);
                        remove_attack_spell(&task->field_0x1f,uVar13);
                      }
                    }
                  }
                  else {
                    remove_attack_spell(&task->field_0x1f,uVar13);
                  }
                }
              }
              else if ((frame_a0.local_9c->flags2 & 0x800000) == 0) {
                iVar15 = has_active_order(ppVar12,4);
                if (((iVar15 == 0) && (ppVar12->state != 0x19)) &&
                   ((ppVar12->state != 0x1d &&
                    (iVar15 = is_not_being_converted((T_object *)ppVar12), iVar15 != 0)))) {
                  order_attack_object(ppVar12,frame_a0.local_9c->id);
                }
              }
              else {
                iVar15 = has_active_order(ppVar12,0x13);
                if (((iVar15 == 0) && (ppVar12->state != 0x19)) && (ppVar12->state != 0x1d)) {
                  order_attack_area(ppVar12,CONCAT11((char)(frame_a0.local_9c->y >> 8),
                                                     (char)(frame_a0.local_9c->x >> 8)) & 0xfefe);
                }
              }
            }
            ppVar12 = (T_person *)ppVar12->next_in_list;
          } while (ppVar12 != (T_person *)0x0);
        }
      }
      else {
        task->phase = 0x10;
        object = (T_building *)random_building_of(game_state.tribes + (byte)task->field_0x1e);
        if ((object == (T_building *)0x0) &&
           (object = (T_building *)random_person_of(game_state.tribes + (byte)task->field_0x1e),
           object == (T_building *)0x0)) {
          task->phase = 0x17;
          return;
        }
        if (object->class == 2) {
          building_inside_point(object,(short *)&frame_a0.local_98);
        }
        else {
          PART(frame_a0.local_98,0,2) = object->x;
          PART(frame_a0.local_98,2,2) = object->y;
        }
        task->target = (uint)object->id;
        PART(local_b2,2,2) = CONCAT11((char)(frame_a0.local_98 >> 0x18),(char)(frame_a0.local_98 >> 8)) & 0xfefe;
        frame_a0.local_94 = 0;
        *(ushort *)&task->field_0x10 = PART(local_b2,2,2);
        *(ushort *)&task->field_0x1a = PART(local_b2,2,2);
        task->field_0x22 = object->class;
        task->field_0x23 = object->model;
        ppVar12 = param_3->people;
        if (ppVar12 != (T_person *)0x0) {
          do {
            bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
            if ((CONCAT31(extraout_var_08,bVar4) != 0) && ((ppVar12->flags2 & 1) == 0)) {
              order_attack_area(ppVar12,*(ushort *)&task->field_0x10);
            }
            ppVar12 = (T_person *)ppVar12->next_in_list;
          } while (ppVar12 != (T_person *)0x0);
        }
      }
      if ((frame_a0.local_9c != (T_object *)0x0) && (frame_a0.local_94 == 0)) {
        return;
      }
    }
    uVar8 = computer_base_cell(param_3);
    local_b8 = uVar8 & 0xfffe;
    ppVar12 = param_3->people;
    frame_a0.local_98 = CONCAT22(uVar8,local_b8 << 8) & 0xfe00ffff;
    if (ppVar12 != (T_person *)0x0) {
      do {
        bVar4 = is_person_in_task((T_building *)ppVar12,param_4 + 1);
        if (CONCAT31(extraout_var_11,bVar4) != 0) {
          order_walk_to(ppVar12,&frame_a0.local_98);
        }
        ppVar12 = (T_person *)ppVar12->next_in_list;
      } while (ppVar12 != (T_person *)0x0);
    }
    set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,0x34);
    task->phase = 0x17;
    return;
  case 0x12:
    iVar15 = next_protection_spell(&task->field_0x1f);
    if (iVar15 != 0) {
      task->phase = 0x13;
      return;
    }
    task->phase = 7;
    return;
  case 0x13:
    puVar19 = frame_a0.local_50;
    for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
      *puVar19 = 0;
      puVar19 = puVar19 + 1;
    }
    piVar20 = frame_a0.local_28;
    for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
      *piVar20 = 0;
      piVar20 = piVar20 + 1;
    }
    close_attack_group(param_3,(int)task,param_4,frame_a0.local_28,frame_a0.local_50,6,0x14);
    return;
  case 0x14:
    task->phase = 0xd;
    task->next_phase = 7;
    return;
  case 0x15:
    frame_a0.local_8c = 0;
    frame_a0.local_94 = 0;
    ppVar12 = (T_person *)tribe_get_shaman(param_3);
    if (ppVar12 == (T_person *)0x0) {
      task->phase = task->next_phase;
      return;
    }
    iVar15 = spell_before_leaving(&task->field_0x1f);
    if (iVar15 == 0) {
      frame_a0.local_8c = 1;
    }
    do {
      if (((frame_a0.local_8c != 0) || (iVar15 = can_shaman_cast((T_object *)ppVar12), iVar15 == 0)) ||
         ((task->remaining & 7) != 0)) break;
      uVar13 = spell_before_leaving(&task->field_0x1f);
      if (uVar13 == 0) {
        frame_a0.local_94 = 1;
        frame_a0.local_8c = 1;
      }
      else {
        cVar6 = spell_payment_type(uVar13,(int)param_3->index);
        if ((CONCAT31(extraout_var_12,cVar6) == 3) || (spell_table[uVar13].cost <= param_3->mana)) {
          uVar8 = level_header.markers[(char)task->field_0x2f];
          local_bc = CONCAT22(PART(local_bc,2,2),uVar8);
          iVar15 = computer_spell_in_range((T_object *)ppVar12,local_bc,uVar13);
          if (iVar15 == 0) {
            if ((person_state_types[ppVar12->state].flags & 8) != 0) {
              frame_a0.local_8c = 1;
              remove_attack_spell(&task->field_0x1f,uVar13);
            }
            frame_a0.local_94 = 1;
          }
          else {
            iVar15 = computer_spell_allowed((T_object *)ppVar12,uVar13);
            if (iVar15 == 0) {
              frame_a0.local_94 = 1;
              remove_attack_spell(&task->field_0x1f,uVar13);
            }
            else {
              cast_computer_spell(param_3,uVar13,uVar8);
              frame_a0.local_94 = 1;
              remove_attack_spell(&task->field_0x1f,uVar13);
            }
          }
        }
        else {
          remove_attack_spell(&task->field_0x1f,uVar13);
        }
      }
    } while (frame_a0.local_94 == 0);
    if (frame_a0.local_8c != 0) {
      iVar15 = 0xf4241;
      frame_a0.local_68 = 0;
      frame_a0.local_7c = 0;
      do {
        frame_a0.local_78 = task->shares + frame_a0.local_7c + -0x29;
        iVar14 = is_attack_spell(*frame_a0.local_78);
        if (iVar14 != 0) {
          frame_a0.local_68 = 1;
          cVar6 = spell_payment_type((uint)*frame_a0.local_78,(int)param_3->index);
          iVar14 = 0;
          if (CONCAT31(extraout_var_13,cVar6) != 3) {
            iVar14 = spell_table[*frame_a0.local_78].cost;
          }
          if (iVar14 <= iVar15) {
            iVar15 = iVar14;
          }
        }
        frame_a0.local_7c = frame_a0.local_7c + 1;
      } while (frame_a0.local_7c < 3);
      if ((frame_a0.local_68 == 0) || (param_3->mana < iVar15)) {
        uVar8 = computer_base_cell(param_3);
        PART(local_bc,2,1) = (undefined1)(uVar8 & 0xfefe);
        PART(local_bc,3,1) = (byte)((uVar8 & 0xfefe) >> 8);
        frame_a0.local_98 = (uint)CONCAT21((ushort)PART(local_bc,3,1) << 8,PART(local_bc,2,1)) << 8;
        order_walk_to(ppVar12,&frame_a0.local_98);
        assign_person_to_task(ppVar12,0);
      }
      task->field_0x2e = 0x20;
      task->phase = 0x16;
      return;
    }
    break;
  case 0x16:
    cVar6 = task->field_0x2e + -1;
    task->field_0x2e = cVar6;
    if (cVar6 == '\0') {
      task->phase = task->next_phase;
      return;
    }
    break;
  case 0x17:
    free_task_people(param_3,param_4 + 1);
    iVar15 = get_attack_result(param_3,(uint)*(ushort *)&task->field_0x18);
    if (iVar15 == 0) {
      set_attack_result(param_3,(uint)*(ushort *)&task->field_0x18,5);
    }
    end_selection(param_3,(int)task);
    free_task(task);
    return;
  }
  return;
LAB_004cb4b0:
  ppVar12 = (T_person *)ppVar12->next_in_list;
  if (ppVar12 == (T_person *)0x0) goto LAB_004cb549;
  goto LAB_004cb498;
LAB_004cbe43:
  ppVar12 = (T_person *)ppVar12->next_in_list;
  if (ppVar12 == (T_person *)0x0) goto LAB_004cbe4e;
  goto LAB_004cbc20;
}
