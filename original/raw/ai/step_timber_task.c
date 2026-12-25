#include "../original.h"

// 004c7a60
/* Computer task: gather wood */

void step_timber_task(T_tribe *tribe,int param_2)

{
  char *pcVar1;
  T_computer_task *task;
  T_object *poVar2;
  T_building *pbVar3;
  ushort uVar4;
  T_object *poVar5;
  int iVar6;
  uint uVar7;
  ushort *puVar8;
  undefined4 local_14;
  undefined2 local_10;
  undefined2 local_e;
  undefined1 local_c;
  undefined1 local_b;
  int local_8;
  int local_4;

  task = tribe->tasks + param_2;
  if ((task->flags & 2) != 0) {
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    task->phase = 2;
    *(short *)&task->scratch = (short)task->target;
    *(short *)((int)&task->scratch + 2) = (short)task->requested;
    *(short *)&task->selected = (short)task->extra;
    *(undefined1 *)((int)&task->remaining + 2) = 0x28;
  case 2:
    iVar6 = search_timber(tribe,(ushort *)task);
    if (iVar6 == 2) {
      task->phase = 3;
      return;
    }
    if (iVar6 == 3) {
      *(undefined1 *)((int)&task->remaining + 3) = 0;
      task->phase = 4;
      task->next_phase = 7;
      return;
    }
    if (iVar6 != 5) {
      return;
    }
    task->phase = 4;
    task->next_phase = 5;
    break;
  case 3:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  case 4:
    acquire_task_selection(tribe,(int)task,task->next_phase);
    return;
  case 5:
    uVar4 = *(ushort *)((int)&task->selected + 2);
    poVar5 = (T_object *)0x0;
    if (((uVar4 != 0) && (poVar2 = object_by_id[uVar4], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar5 = poVar2;
    }
    if (poVar5 == (T_object *)0x0) {
      task->phase = 3;
      return;
    }
    task->phase = 6;
    task->next_phase = 9;
    tribe->command_delay = 0x14;
    if ((poVar5->flags2 & 0x100000) == 0) {
      poVar5->field_0x7d = poVar5->state;
      empty_unit_function(poVar5);
      poVar5->state = 0xe;
      init_object_state(poVar5);
      return;
    }
    break;
  case 6:
    set_task_phase(tribe,task,task->next_phase);
    return;
  case 7:
    local_14 = (ushort)task->scratch & 0xfffffefe;
    local_10 = ((byte)local_14 + 1) * 0x100;
    local_4 = 0;
    local_e = (PART(local_14,1,1) + 1) * 0x100;
    local_b = (undefined1)(PART(local_14,1,1) + 1);
    local_c = (undefined1)((ushort)local_10 >> 8);
    do {
      if (task->phase != 7) break;
      if (*(char *)((int)&task->remaining + 3) < '\x02') {
        poVar5 = (T_object *)select_computer_person(tribe,2,2,0xffffffff,1,task->target,0x20);
        if (poVar5 == (T_object *)0x0) {
          local_8 = 1;
          uVar4 = (&game_state.cells[0].building)
                  [((task->target & 0xfeU) * 2 | task->target & 0xfe00U) * 2] & 0x3ff;
          if ((uVar4 != 0) && (poVar5 = object_by_id[uVar4], poVar5 != (T_object *)0x0)) {
            if (poVar5->class == 2) {
              poVar5 = object_by_id[*(short *)&poVar5->field_0x82];
            }
            if ((poVar5 != (T_object *)0x0) && (2 < (byte)poVar5->field_0x9a)) {
              local_14 = 0;
              puVar8 = (ushort *)&poVar5->field_0x6a;
              do {
                poVar5 = (T_object *)0x0;
                if (((*puVar8 != 0) && (poVar2 = object_by_id[*puVar8], (poVar2->flags2 & 1) == 0))
                   && (poVar2->class != 0)) {
                  poVar5 = poVar2;
                }
                if (((poVar5 != (T_object *)0x0) && (poVar5->state != 0xe)) &&
                   (iVar6 = can_walk_to(poVar5,(ushort *)&local_c), iVar6 != 0)) {
                  pcVar1 = (char *)((int)&task->remaining + 3);
                  *pcVar1 = *pcVar1 + '\x01';
                  if ((poVar5->flags2 & 0x100000) == 0) {
                    poVar5->field_0x7d = poVar5->state;
                    empty_unit_function(poVar5);
                    poVar5->state = 0xe;
                    init_object_state(poVar5);
                  }
                  local_8 = 0;
                  break;
                }
                puVar8 = puVar8 + 1;
                local_14 = local_14 + 1;
              } while ((int)local_14 < 0x14);
            }
          }
          if (local_8 != 0) {
            if (*(char *)((int)&task->remaining + 3) < '\x01') {
              release_selection(tribe,(int)task);
              task->phase = 3;
            }
            else {
              task->phase = 6;
              task->next_phase = 8;
              tribe->command_delay = 0x14;
            }
          }
        }
        else {
          iVar6 = can_walk_to(poVar5,(ushort *)&local_c);
          if (iVar6 == 0) {
            poVar5->flags4 = poVar5->flags4 & 0xefffffff;
          }
          else {
            pcVar1 = (char *)((int)&task->remaining + 3);
            *pcVar1 = *pcVar1 + '\x01';
            if ((poVar5->flags2 & 0x100000) == 0) {
              poVar5->field_0x7d = poVar5->state;
              empty_unit_function(poVar5);
              poVar5->state = 0xe;
              init_object_state(poVar5);
            }
          }
        }
      }
      else {
        task->phase = 6;
        task->next_phase = 8;
        tribe->command_delay = 0x14;
      }
      local_4 = local_4 + 1;
    } while (local_4 < 2);
    if (*(char *)((int)&task->remaining + 3) == '\0') {
      release_selection(tribe,(int)task);
      task->phase = 3;
      return;
    }
    break;
  case 8:
    stage_order(tribe,7,0,(ushort)task->scratch);
    if ((char)task->elapsed != '\0') {
      uVar7 = computer_base_cell(tribe);
      task->target = uVar7 & 0xffff;
    }
    uVar4 = (&game_state.cells[0].building)
            [((task->target & 0xfeU) * 2 | task->target & 0xfe00U) * 2] & 0x3ff;
    if ((uVar4 != 0) && (pbVar3 = (T_building *)object_by_id[uVar4], pbVar3 != (T_building *)0x0)) {
      if (pbVar3->class == 2) {
        building_outside_point(pbVar3,&local_10);
        uVar4 = CONCAT11(PART(local_e,1,1),PART(local_10,1,1));
      }
      else {
        building_plan_outside_point();
        uVar4 = CONCAT11(PART(local_e,1,1),PART(local_10,1,1));
      }
      task->target = (uVar4 & 0xfffe) & 0xfeff;
    }
    stage_order(tribe,3,0,(ushort)task->target);
    stage_order(tribe,9,0,(ushort)task->target);
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 3;
    return;
  case 9:
    if ((char)task->elapsed != '\0') {
      uVar7 = computer_base_cell(tribe);
      task->target = uVar7 & 0xffff;
    }
    uVar4 = (&game_state.cells[0].building)
            [((task->target & 0xfeU) * 2 | task->target & 0xfe00U) * 2] & 0x3ff;
    if ((uVar4 != 0) && (pbVar3 = (T_building *)object_by_id[uVar4], pbVar3 != (T_building *)0x0)) {
      if (pbVar3->class == 2) {
        building_outside_point(pbVar3,&local_10);
        uVar4 = CONCAT11(PART(local_e,1,1),PART(local_10,1,1));
      }
      else {
        building_plan_outside_point();
        uVar4 = CONCAT11(PART(local_e,1,1),PART(local_10,1,1));
      }
      task->target = (uVar4 & 0xfffe) & 0xfeff;
    }
    stage_order(tribe,3,0,(ushort)task->target);
    stage_order(tribe,9,0,(ushort)task->target);
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 3;
    return;
  }
  return;
}
