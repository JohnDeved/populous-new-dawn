#include "../original.h"

// 004c9340
/* Task 13: a Spy disguises, walks to a building and sabotages it */

void step_spy_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  T_building *pbVar1;
  ushort uVar2;
  T_object *object;
  T_building *building;
  undefined2 uStack_4;
  undefined2 local_2;

  task = tribe->tasks + param_2;
  if (task->phase == 0) {
    building = (T_building *)CONCAT22(local_2,uStack_4);
  }
  else {
    uVar2 = (ushort)task->scratch;
    building = (T_building *)0x0;
    if (((uVar2 != 0) && (pbVar1 = (T_building *)object_by_id[uVar2], (pbVar1->flags2 & 1) == 0)) &&
       (pbVar1->class != 0)) {
      building = pbVar1;
    }
    if ((building == (T_building *)0x0) || ((task->flags & 2) != 0)) {
      end_selection(tribe,(int)task);
      free_task(task);
      return;
    }
    if (tribe->index == building->tribe) {
      end_selection(tribe,(int)task);
      free_task(task);
      return;
    }
  }
  switch(task->phase) {
  case 0:
    task->scratch = task->target;
    task->phase = 3;
  case 3:
    acquire_task_selection(tribe,(int)task,2);
    break;
  case 2:
    object = (T_object *)select_computer_person(tribe,5,5,0xffffffff,0,0,7);
    if (object == (T_object *)0x0) {
      task->phase = 6;
      return;
    }
    task->phase = 4;
    tribe->command_delay = 0x14;
    if ((object->flags2 & 0x100000) == 0) {
      object->field_0x7d = object->state;
      empty_unit_function(object);
      object->state = 0xe;
      init_object_state(object);
      return;
    }
    break;
  case 4:
    set_task_phase(tribe,task,5);
    return;
  case 5:
    stage_order(tribe,0x10,(uint)(ushort)(short)building->tribe,0);
    building_outside_point(building,&uStack_4);
    stage_order(tribe,9,0,CONCAT11(PART(local_2,1,1),PART(uStack_4,1,1)) & 0xfefe);
    building_inside_point(building,&uStack_4);
    stage_order(tribe,0xf,task->scratch,CONCAT11(PART(local_2,1,1),PART(uStack_4,1,1)) & 0xfefe);
    uVar2 = computer_base_cell(tribe);
    stage_order(tribe,3,0,uVar2);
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
  return;
}
