#include "../original.h"

// 004c9920
/* Task 16: send Braves to a Boat House or Balloon Hut */

void step_workshop_staffing(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  ushort uVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  ushort *puVar5;
  T_object *local_8;
  undefined4 local_4;

  uVar1 = (ushort)tribe->tasks[param_2].target;
  task = tribe->tasks + param_2;
  local_8 = (T_object *)0x0;
  if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    local_8 = poVar2;
  }
  if ((local_8 == (T_object *)0x0) || ((task->flags & 2) != 0)) {
    end_selection(tribe,(int)task);
    free_task(task);
  }
  else {
    switch(task->phase) {
    case 0:
      task->scratch = 0;
      task->phase = 2;
    case 2:
      acquire_task_selection(tribe,(int)task,3);
      return;
    case 3:
      iVar4 = ((uint)unit_type_array_building[local_8->model].slots - (int)(char)local_8->field_0xa6
              ) - task->scratch;
      if (99 < iVar4) {
        iVar4 = 100;
      }
      iVar3 = 0;
      if (0 < iVar4) {
        local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)(local_8->x >> 8)) & 0xfffffffe;
        local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)(local_8->y >> 8),(undefined1)local_4)) &
                  0xfffffeff;
        iVar3 = select_computer_people(tribe,2,2,local_8->id,1,local_4,0,iVar4,selected_people);
      }
      if (iVar3 == 0) {
        if (task->scratch != 0) {
          task->phase = 4;
          tribe->command_delay = 0x14;
          return;
        }
        release_selection(tribe,(int)task);
        release_selected_to_idle(tribe);
        task->phase = 7;
        return;
      }
      task->scratch = task->scratch + iVar3;
      if (0 < iVar3) {
        puVar5 = selected_people + 1;
        local_4 = iVar3;
        do {
          poVar2 = object_by_id[*puVar5];
          if ((poVar2->flags2 & 0x100000) == 0) {
            poVar2->field_0x7d = poVar2->state;
            empty_unit_function(poVar2);
            poVar2->state = 0xe;
            init_object_state(poVar2);
          }
          poVar2->field_0x77 = poVar2->field_0x77 | 8;
          puVar5 = puVar5 + 2;
          local_4 = local_4 + -1;
        } while (local_4 != 0);
      }
      iVar4 = (uint)unit_type_array_building[local_8->model].slots - (int)(char)local_8->field_0xa6;
      if (iVar4 == task->scratch || iVar4 - task->scratch < 0) {
        task->phase = 4;
        tribe->command_delay = 0x14;
        return;
      }
      break;
    case 4:
      set_task_phase(tribe,task,5);
      return;
    case 5:
      if ((tribe->index == local_8->tribe) && (local_8->state != 1)) {
        stage_order(tribe,8,(uint)local_8->id,0);
        release_selection(tribe,(int)task);
        commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
        release_people_in_state(tribe,0xe);
        task->phase = 7;
        return;
      }
      release_selection(tribe,(int)task);
      release_selected_to_idle(tribe);
      task->phase = 7;
      return;
    case 6:
      task->phase = 7;
      return;
    case 7:
      end_selection(tribe,(int)task);
      free_task(task);
      return;
    }
  }
  return;
}
