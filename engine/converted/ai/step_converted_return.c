#include "../original.h"

// 004c8070
/* Computer task: bring converted people home */

void step_converted_return(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  T_person *object;
  ushort cell;
  int iVar1;

  task = tribe->tasks + param_2;
  switch(tribe->tasks[param_2].phase) {
  case 0:
    break;
  default:
    return;
  case 2:
    goto sw_004c8094_caseD_2;
  case 3:
    for (object = tribe->people; object != (T_person *)0x0; object = (T_person *)object->next_in_list) {
      if (((object->flags4 & 0x40000) != 0) &&
         (object->flags4 = object->flags4 & 0xfffbffff, (object->flags2 & 0x100000) == 0)) {
        object->previous_state = object->state;
        empty_unit_function(object);
        object->state = 0xe;
        init_object_state((T_object *)object);
      }
    }
    task->phase = 4;
    tribe->command_delay = 0x14;
    return;
  case 4:
    set_task_phase(tribe,task,5);
    return;
  case 5:
    cell = computer_base_cell(tribe);
    stage_order(tribe,3,0,cell);
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 6;
    return;
  case 6:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  task->phase = 2;
sw_004c8094_caseD_2:
  iVar1 = try_take_selection(tribe,(int)task);
  if (iVar1 == 0) {
    return;
  }
  task->phase = 3;
  return;
}
