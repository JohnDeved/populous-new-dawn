#include "../original.h"

// 004c5f70
/* Computer task: defend against an attack */

void step_defense_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  T_object *poVar1;
  T_person *person;
  byte bVar2;
  byte bVar3;
  undefined2 uVar4;
  uint uVar5;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  undefined3 extraout_var_01;
  T_object *poVar6;
  int iVar7;
  ushort uVar8;
  undefined4 uVar9;
  T_person *ppVar10;
  ushort *puVar11;
  int *piVar12;
  struct __attribute__((packed)) { undefined2 local_64; byte local_62; byte bStack_61; byte bStack_60; byte bStack_5f; undefined2 uStack_5e; undefined4 local_5c; undefined4 local_58; undefined4 local_54; int local_50[10]; int local_28[10]; } frame_64;

  task = param_1->tasks + param_2;
  if (task->phase < 3) {
    uVar8 = (ushort)task->target;
    poVar6 = (T_object *)0x0;
    if (((uVar8 != 0) && (poVar1 = object_by_id[uVar8], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      poVar6 = poVar1;
    }
    if (poVar6 != (T_object *)0x0) goto LAB_004c5fc8;
  }
  else if ((task->flags & 2) == 0) goto LAB_004c5fc8;
  task->phase = 7;
LAB_004c5fc8:
  uVar5 = (uint)task->phase;
  switch(uVar5) {
  case 0:
    *(short *)&task->field_0x10 = (short)task->requested;
    task->elapsed = 1;
    task->field_0x25 = 1;
    task->phase = 2;
  case 2:
    iVar7 = try_take_selection(param_1,(int)task);
    if (iVar7 != 0) {
      task->scratch = 0;
      task->remaining = -1;
      if (((((game_state.computer_attributes[param_1->index][0x20] != 0) &&
            (spell_table[2].cost + 50000 < param_1->mana)) &&
           (poVar6 = tribe_get_shaman(param_1), poVar6 != (T_object *)0x0)) &&
          ((iVar7 = can_shaman_cast(poVar6), iVar7 != 0 &&
           (iVar7 = computer_spell_in_range
                              (poVar6,CONCAT22((short)((uint)iVar7 >> 0x10),
                                               *(undefined2 *)&task->field_0x10),2), iVar7 != 0))))
         && (iVar7 = computer_spell_allowed(poVar6,2), iVar7 != 0)) {
        cast_computer_spell(param_1,2,*(ushort *)&task->field_0x10);
      }
      task->field_0x24 = 0;
      task->phase = 3;
    }
    break;
  case 3:
    uVar8 = 0;
    uVar9 = 0xffffffff;
    do {
      if (4 < (byte)task->field_0x24) break;
      bVar2 = task->field_0x24 + 1;
      task->field_0x24 = bVar2;
      uVar5 = bVar2 - 1;
      switch(uVar5) {
      case 0:
        uVar9 = 2;
        uVar8 = *(ushort *)&task->field_0x1a;
        break;
      case 1:
        uVar9 = 3;
        uVar8 = *(ushort *)&task->field_0x1c;
        break;
      case 2:
        uVar9 = 6;
        uVar8 = *(ushort *)&task->field_0x1e;
        break;
      case 3:
        uVar9 = 4;
        uVar8 = *(ushort *)&task->field_0x20;
      }
    } while (uVar8 == 0);
    if (99 < uVar8) {
      uVar8 = 100;
    }
    if (uVar8 != 0) {
      uVar5 = select_computer_people
                        (param_1,uVar9,uVar9,0xffffffff,1,
                         CONCAT22((short)(uVar5 >> 0x10),*(undefined2 *)&task->field_0x10),0x47,
                         uVar8,selected_people);
      frame_64.bStack_60 = (byte)uVar5;
      frame_64.bStack_5f = (byte)(uVar5 >> 8);
      frame_64.uStack_5e = (undefined2)(uVar5 >> 0x10);
      if (uVar5 != 0) {
        task->scratch = task->scratch + uVar5;
        if (0 < (int)uVar5) {
          puVar11 = selected_people + 1;
          frame_64.local_5c = param_2 + 1;
          frame_64.local_54 = uVar5;
          do {
            poVar6 = object_by_id[*puVar11];
            if ((poVar6->flags2 & 0x100000) == 0) {
              poVar6->field_0x7d = poVar6->state;
              empty_unit_function(poVar6);
              poVar6->state = 0xe;
              init_object_state(poVar6);
            }
            puVar11 = puVar11 + 2;
            assign_person_to_task(poVar6,frame_64.local_5c);
            frame_64.local_54 = frame_64.local_54 - 1;
          } while (frame_64.local_54 != 0);
        }
        switch(uVar9) {
        case 2:
          *(short *)&task->field_0x1a = *(short *)&task->field_0x1a - CONCAT11(frame_64.bStack_5f,frame_64.bStack_60);
          break;
        case 3:
          *(short *)&task->field_0x1c = *(short *)&task->field_0x1c - CONCAT11(frame_64.bStack_5f,frame_64.bStack_60);
          break;
        case 4:
          *(short *)&task->field_0x20 = *(short *)&task->field_0x20 - CONCAT11(frame_64.bStack_5f,frame_64.bStack_60);
          break;
        case 6:
          *(short *)&task->field_0x1e = *(short *)&task->field_0x1e + CONCAT11(frame_64.bStack_5f,frame_64.bStack_60);
        }
      }
    }
    if (task->field_0x24 == '\x05') {
      if (task->field_0x25 != '\0') {
        iVar7 = (uint)*(ushort *)&task->field_0x20 +
                (uint)*(ushort *)&task->field_0x1a + (uint)*(ushort *)&task->field_0x1c +
                (uint)*(ushort *)&task->field_0x1e;
        if (iVar7 != 0) {
          task->field_0x24 = 0;
          *(undefined2 *)&task->field_0x1a = 0;
          *(undefined2 *)&task->field_0x20 = 0;
          uVar4 = (undefined2)iVar7;
          if (*(short *)&task->field_0x1e == 0) {
            *(undefined2 *)&task->field_0x1e = uVar4;
            return;
          }
          if (*(short *)&task->field_0x1c == 0) {
            *(undefined2 *)&task->field_0x1c = uVar4;
            return;
          }
        }
        task->field_0x25 = 0;
      }
      if (task->scratch == 0) {
        release_selection(param_1,(int)task);
        task->phase = 7;
        return;
      }
      task->phase = 4;
      param_1->command_delay = 0x14;
      return;
    }
    break;
  case 4:
    set_task_phase(param_1,task,5);
    return;
  case 5:
    frame_64.local_64 = *(undefined2 *)&task->field_0x10;
    iVar7 = find_standable_cell(&frame_64.local_64);
    if (iVar7 != 0) {
      stage_order(param_1,3,0,*(ushort *)&task->field_0x10);
      commit_person_orders(param_1,4,0xffffffff,0xffffffff);
      release_selected_of_models(param_1,'\x0e',4,0xffffffff,0xffffffff);
    }
    stage_order(param_1,0x13,0x808,*(ushort *)&task->field_0x10);
    release_selection(param_1,(int)task);
    commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(param_1,0xe);
    task->phase = 6;
    return;
  case 6:
    frame_64.local_5c = 0;
    piVar12 = frame_64.local_50;
    for (iVar7 = 10; iVar7 != 0; iVar7 = iVar7 + -1) {
      *piVar12 = 0;
      piVar12 = piVar12 + 1;
    }
    piVar12 = frame_64.local_28;
    for (iVar7 = 10; iVar7 != 0; iVar7 = iVar7 + -1) {
      *piVar12 = 0;
      piVar12 = piVar12 + 1;
    }
    collect_nearby_targets(param_1,*(undefined2 *)&task->field_0x10,frame_64.local_50,frame_64.local_28,10,7);
    ppVar10 = param_1->people;
    if (ppVar10 != (T_person *)0x0) {
      do {
        bVar2 = is_person_in_task((T_building *)ppVar10,param_2 + 1U);
        if ((CONCAT31(extraout_var,bVar2) != 0) && ((ppVar10->flags2 & 1) == 0)) {
          if ((task->elapsed != 0) && ((ppVar10->state == 0x19 || (ppVar10->state == 0x1d)))) {
            task->elapsed = 0;
            frame_64.local_54 = CONCAT31(((B3 *)((uint8_t *)&(frame_64.local_54) + 1))->v,(char)(ppVar10->x >> 8)) & 0xfffffffe;
            frame_64.local_54 = CONCAT22(PART(frame_64.local_54,2,2),
                                CONCAT11((char)(ppVar10->y >> 8),(undefined1)frame_64.local_54)) & 0xfffffeff
            ;
            *(undefined2 *)&task->field_0x10 = (undefined2)frame_64.local_54;
            for (person = param_1->people; person != (T_person *)0x0;
                person = (T_person *)person->next_in_list) {
              bVar2 = is_person_in_task((T_building *)person,param_2 + 1U);
              if (CONCAT31(extraout_var_00,bVar2) != 0) {
                order_attack_area(person,*(ushort *)&task->field_0x10);
              }
            }
          }
          iVar7 = is_route_blocked(ppVar10);
          if (iVar7 != 0) {
            assign_person_to_task(ppVar10,0);
            clear_person_orders(ppVar10);
            cancel_obstacle_steering((T_object *)ppVar10);
            if ((ppVar10->flags2 & 0x100000) == 0) {
              ppVar10->previous_state = ppVar10->state;
              if (((byte)game_state.game_flags & 2) == 0) {
                bVar2 = ppVar10->model;
LAB_004c649b:
                bVar2 = person_types[bVar2].default_state;
              }
              else {
                bVar2 = ppVar10->model;
                if (bVar2 != 7) goto LAB_004c649b;
                bVar2 = 0x27;
              }
              empty_unit_function(ppVar10);
              ppVar10->state = bVar2;
              init_object_state((T_object *)ppVar10);
            }
          }
          frame_64.local_5c = frame_64.local_5c + 1;
          if ((person_state_types[ppVar10->state].flags & 8) != 0) {
            if (frame_64.local_28[0] == 0) {
              if (frame_64.local_50[0] == 0) goto LAB_004c6554;
              building_inside_point((T_building *)object_by_id[frame_64.local_50[0]],(short *)&frame_64.local_58);
              bVar2 = (byte)((ushort)(short)frame_64.local_58 >> 8);
              frame_64.local_62 = bVar2 & 0xfe;
              bVar3 = (byte)((ushort)PART(frame_64.local_58,2,2) >> 8);
              frame_64.bStack_61 = bVar3 & 0xfe;
              uVar8 = CONCAT11(bVar3,bVar2);
            }
            else {
              bVar2 = (byte)(object_by_id[frame_64.local_28[0]]->x >> 8);
              frame_64.bStack_60 = bVar2 & 0xfe;
              bVar3 = (byte)(object_by_id[frame_64.local_28[0]]->y >> 8);
              frame_64.bStack_5f = bVar3 & 0xfe;
              uVar8 = CONCAT11(bVar3,bVar2);
            }
            order_attack_area(ppVar10,uVar8 & 0xfefe);
          }
        }
LAB_004c6554:
        ppVar10 = (T_person *)ppVar10->next_in_list;
      } while (ppVar10 != (T_person *)0x0);
    }
    if (frame_64.local_5c == 0) {
      task->phase = 7;
    }
    if ((frame_64.local_50[0] == 0) && (frame_64.local_28[0] == 0)) {
      uVar4 = computer_base_cell(param_1);
      frame_64.local_5c = CONCAT22(PART(frame_64.local_5c,2,2),uVar4);
      uVar9 = frame_64.local_5c;
      PART(frame_64.local_5c,0,1) = (byte)uVar4;
      ((B3 *)((uint8_t *)&(frame_64.local_5c) + 1))->v = SUB43(uVar9,1);
      frame_64.local_5c = CONCAT31(((B3 *)((uint8_t *)&(frame_64.local_5c) + 1))->v,(byte)frame_64.local_5c) & 0xfffffefe;
      PART(frame_64.local_58,0,2) = (ushort)(byte)frame_64.local_5c << 8;
      PART(frame_64.local_58,2,2) = (ushort)PART(frame_64.local_5c,1,1) << 8;
      ppVar10 = param_1->people;
      if (ppVar10 != (T_person *)0x0) {
        do {
          bVar2 = is_person_in_task((T_building *)ppVar10,param_2 + 1);
          if (CONCAT31(extraout_var_01,bVar2) != 0) {
            order_walk_to(ppVar10,&frame_64.local_58);
          }
          ppVar10 = (T_person *)ppVar10->next_in_list;
        } while (ppVar10 != (T_person *)0x0);
      }
      task->phase = 7;
      return;
    }
    break;
  case 7:
    free_task_people(param_1,param_2 + 1);
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  return;
}
