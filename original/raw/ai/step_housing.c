#include "../original.h"

// 004c81a0
/* Computer task: send homeless people into huts */

void step_housing(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  ushort uVar1;
  T_object *poVar2;
  T_person *ppVar3;
  bool bVar4;
  int iVar5;
  T_object *poVar6;
  undefined2 local_2;

  task = tribe->tasks + param_2;
  if ((task->flags & 2) != 0) {
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    break;
  default:
    return;
  case 3:
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  case 4:
    acquire_task_selection(tribe,(int)task,5);
    return;
  case 5:
    uVar1 = (ushort)task->target;
    bVar4 = false;
    poVar6 = (T_object *)0x0;
    if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar6 = poVar2;
    }
    if (poVar6 == (T_object *)0x0) {
      task->phase = 3;
      return;
    }
    iVar5 = is_person_available(poVar6);
    if ((iVar5 != 0) && ((poVar6->field_0x77 & 8) == 0)) {
      if ((poVar6->flags2 & 0x100000) == 0) {
        poVar6->field_0x7d = poVar6->state;
        empty_unit_function(poVar6);
        poVar6->state = 0xe;
        init_object_state(poVar6);
      }
      bVar4 = true;
    }
    if (!bVar4) {
      task->phase = 3;
      return;
    }
    task->phase = 6;
    tribe->command_delay = 0x14;
    return;
  case 6:
    set_task_phase(tribe,task,7);
    return;
  case 7:
    uVar1 = *(ushort *)((int)&task->selected + 2);
    poVar6 = (T_object *)0x0;
    if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar6 = poVar2;
    }
    if (((poVar6 != (T_object *)0x0) && (poVar6->class == 2)) &&
       ((tribe->index == poVar6->tribe && (poVar6->state != 1)))) {
      stage_order(tribe,8,CONCAT22((short)((uint)(param_2 * 0x52) >> 0x10),uVar1),0);
      for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list)
      {
        if (ppVar3->state == 0xe) {
          ppVar3->flags3 = ppVar3->flags3 | 1;
        }
      }
      release_selection(tribe,(int)task);
      commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(tribe,0xe);
      task->phase = 3;
      return;
    }
    release_selection(tribe,(int)task);
    release_selected_to_idle(tribe);
    task->phase = 3;
    return;
  }
  uVar1 = (ushort)task->target;
  poVar6 = (T_object *)0x0;
  if (((uVar1 != 0) && (poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0)) &&
     (poVar2->class != 0)) {
    poVar6 = poVar2;
  }
  if (poVar6 == (T_object *)0x0) {
    task->phase = 3;
    return;
  }
  local_2 = CONCAT11((char)(poVar6->y >> 8),(char)(poVar6->x >> 8)) & 0xfefe;
  *(ushort *)&task->scratch = local_2;
  iVar5 = find_vacant_home(tribe,task);
  if (iVar5 == 2) {
    task->phase = 3;
    return;
  }
  if (iVar5 == 0xb) {
    if (((poVar6->flags2 & 0x800000) != 0) &&
       (local_2 = CONCAT11((char)(poVar6->y >> 8),(char)(poVar6->x >> 8)),
       ((&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff) ==
       *(ushort *)((int)&task->selected + 2))) {
      task->phase = 3;
      return;
    }
    task->phase = 4;
    return;
  }
  return;
}
