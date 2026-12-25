#include "../original.h"

// 004cf2e0
/* Task 25: send every person of the tribe, also the Shaman, to a marker */

void step_gather_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  bool bVar1;
  undefined3 uVar2;
  char cVar3;
  undefined2 uVar4;
  int iVar5;
  int iVar6;
  T_person *object;
  undefined4 local_c;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  task = tribe->tasks + param_2;
  switch(task->phase) {
  case 0:
    task->phase = 2;
  case 2:
    acquire_task_selection(tribe,(int)task,3);
    return;
  default:
    return;
  case 3:
    for (object = tribe->people; object != (T_person *)0x0; object = (T_person *)object->next_in_list) {
      if ((object->flags2 & 0x100000) == 0) {
        object->previous_state = object->state;
        empty_unit_function(object);
        object->state = 0xe;
        init_object_state((T_object *)object);
      }
    }
    task->phase = 4;
    return;
  case 4:
    set_task_phase(tribe,task,5);
    return;
  case 5:
    iVar6 = 0;
    bVar1 = false;
    break;
  case 6:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  do {
    if (bVar1) goto LAB_004cf414;
    uVar4 = spiral_cell(CONCAT22((short)((uint)task->target >> 0x10),
                                 level_header.markers[task->target]),iVar6,0);
    PART(local_c,2,1) = (byte)uVar4;
    PART(local_c,3,1) = (byte)((ushort)uVar4 >> 8);
    uVar2 = CONCAT12(PART(local_c,2,1),uVar4);
    PART(local_c,2,1) = PART(local_c,2,1) & 0xfe;
    local_8 = (PART(local_c,2,1) + 1) * 0x100;
    local_c = CONCAT13(PART(local_c,3,1),uVar2) & 0xfefeffff;
    uStack_6 = (PART(local_c,3,1) + 1) * 0x100;
    iVar5 = calc_point_height(local_8,uStack_6);
    local_4 = (undefined2)iVar5;
    cVar3 = standing_collision(&local_8,'\0');
    if (cVar3 == '\0') {
      bVar1 = true;
    }
    iVar6 = iVar6 + 1;
  } while (iVar6 < 0x17);
  if (!bVar1) {
    release_selection(tribe,(int)task);
    release_people_in_state(tribe,0xe);
    task->phase = 6;
    return;
  }
LAB_004cf414:
  stage_order(tribe,3,0,(ushort)local_c);
  release_selection(tribe,(int)task);
  commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
  release_people_in_state(tribe,0xe);
  task->phase = 6;
  return;
}
