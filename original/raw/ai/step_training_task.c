#include "../original.h"

// 004c8490
/* Computer task: send people to be trained */

void step_training_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  byte bVar1;
  ushort uVar2;
  T_object *poVar3;
  int iVar4;
  uint uVar5;
  T_object *poVar6;
  ushort *puVar7;
  T_object *poVar8;
  undefined4 local_8;
  int local_4;

  poVar6 = (T_object *)0x0;
  task = param_1->tasks + param_2;
  uVar2 = (ushort)task->target;
  if (((uVar2 != 0) && (poVar8 = object_by_id[uVar2], (poVar8->flags2 & 1) == 0)) &&
     (poVar8->class != 0)) {
    poVar6 = poVar8;
  }
  if ((poVar6 == (T_object *)0x0) || ((task->flags & 2) != 0)) {
    end_selection(param_1,(int)task);
    free_task(task);
  }
  else {
    switch(task->phase) {
    case 0:
      task->phase = 2;
    case 2:
      iVar4 = local_8;
      switch(poVar6->model) {
      case 5:
        local_8 = 4;
        iVar4 = 6;
        break;
      case 6:
        local_8 = 5;
        iVar4 = 5;
        break;
      case 7:
        local_8 = 3;
        iVar4 = 7;
        break;
      case 8:
        local_8 = 6;
        iVar4 = 8;
      }
      task->remaining = task->requested;
      if (task->requested == 0) {
        bVar1 = *(byte *)(param_1->index * 0x30 + 0x9607ea + iVar4);
        uVar5 = param_1->people_count;
        uVar2 = param_1->people_by_model[local_8];
        iVar4 = committed_training(param_1,(uint)poVar6->model,param_2);
        iVar4 = ((int)(bVar1 * uVar5) / 100 - (int)(short)uVar2) - iVar4;
        task->remaining = iVar4;
        if (iVar4 < 0) {
          task->remaining = 0;
        }
        uVar5 = (uint)game_state.computer_attributes[param_1->index][0x21];
        if ((int)uVar5 <= task->remaining) {
          task->remaining = uVar5;
        }
      }
      local_8 = 0;
      if (unit_type_array_building[poVar6->model].slots == 0) {
        poVar8 = (T_object *)0x0;
      }
      else {
        puVar7 = (ushort *)&poVar6->field_0x86;
        do {
          poVar8 = (T_object *)0x0;
          if (((*puVar7 != 0) && (poVar3 = object_by_id[*puVar7], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar8 = poVar3;
          }
          if ((poVar8 != (T_object *)0x0) && (poVar8->model != 2)) {
            leave_building_slot(poVar6,(int)poVar8);
          }
          puVar7 = puVar7 + 1;
          local_8 = local_8 + 1;
        } while ((int)local_8 < (int)(uint)unit_type_array_building[poVar6->model].slots);
      }
      if ((uint)unit_type_array_building[poVar6->model].slots == (int)(char)poVar6->field_0xa6) {
        leave_building_slot(poVar6,(int)poVar8);
      }
      task->selected = 0;
      if (task->remaining != 0) {
        task->phase = 3;
        return;
      }
      task->phase = 8;
      return;
    case 3:
      acquire_task_selection(param_1,(int)task,4);
      return;
    case 4:
      iVar4 = task->remaining;
      if (99 < iVar4) {
        iVar4 = 100;
      }
      if (iVar4 < 1) {
        local_4 = 0;
      }
      else {
        local_8 = CONCAT31(((B3 *)((uint8_t *)&(local_8) + 1))->v,(char)(poVar6->x >> 8)) & 0xfffffffe;
        local_8 = CONCAT22(PART(local_8,2,2),CONCAT11((char)(poVar6->y >> 8),(undefined1)local_8)) &
                  0xfffffeff;
        local_4 = select_computer_people(param_1,2,2,poVar6->id,1,local_8,6,iVar4,selected_people);
      }
      if (local_4 == 0) {
        if (task->selected != 0) {
          task->phase = 5;
          param_1->command_delay = 0x14;
          return;
        }
        release_selection(param_1,(int)task);
        release_selected_to_idle(param_1);
        task->phase = 8;
        return;
      }
      task->selected = task->selected + local_4;
      if (0 < local_4) {
        puVar7 = selected_people + 1;
        local_8 = local_4;
        do {
          poVar6 = object_by_id[*puVar7];
          if ((poVar6->flags2 & 0x100000) == 0) {
            poVar6->field_0x7d = poVar6->state;
            empty_unit_function(poVar6);
            poVar6->state = 0xe;
            init_object_state(poVar6);
          }
          poVar6->field_0x77 = poVar6->field_0x77 | 8;
          puVar7 = puVar7 + 2;
          local_8 = local_8 + -1;
        } while (local_8 != 0);
      }
      local_4 = task->remaining - local_4;
      task->remaining = local_4;
      if (local_4 < 1) {
        task->phase = 5;
        param_1->command_delay = 0x14;
        return;
      }
      break;
    case 5:
      set_task_phase(param_1,task,6);
      return;
    case 6:
      if ((poVar6->tribe == param_1->index) && (poVar6->state != 1)) {
        stage_order(param_1,8,(uint)poVar6->id,0);
        release_selection(param_1,(int)task);
        commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
        release_people_in_state(param_1,0xe);
        task->phase = 7;
        task->elapsed = 0;
        return;
      }
      release_selection(param_1,(int)task);
      release_selected_to_idle(param_1);
      task->phase = 8;
      return;
    case 7:
      iVar4 = count_active_tasks(param_1);
      task->elapsed = task->elapsed + iVar4;
      if (((uint)unit_type_array_building[poVar6->model].slots == (int)(char)poVar6->field_0xa6) ||
         (300 < task->elapsed)) {
        task->phase = 8;
        return;
      }
      break;
    case 8:
      end_selection(param_1,(int)task);
      free_task(task);
      return;
    }
  }
  return;
}
