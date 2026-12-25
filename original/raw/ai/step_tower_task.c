#include "../original.h"

// 004c8910
/* Computer task: staff a guard tower */

void step_tower_task(T_tribe *tribe,int param_2)

{
  T_computer_task *task;
  byte bVar1;
  ushort uVar2;
  T_person *ppVar3;
  T_object *poVar4;
  T_object *poVar5;
  ushort *puVar6;
  T_object *poVar7;
  int iVar8;
  undefined4 local_4;

  uVar2 = (ushort)tribe->tasks[param_2].target;
  poVar7 = (T_object *)0x0;
  task = tribe->tasks + param_2;
  if (((uVar2 != 0) && (poVar5 = object_by_id[uVar2], (poVar5->flags2 & 1) == 0)) &&
     (poVar5->class != 0)) {
    poVar7 = poVar5;
  }
  if ((poVar7 == (T_object *)0x0) || ((task->flags & 2) != 0)) {
    end_selection(tribe,(int)task);
    free_task(task);
  }
  else {
    switch(task->phase) {
    case 0:
      task->scratch = 0;
      task->phase = 2;
      if (task->requested == 0) {
        task->selected = 6;
        task->remaining = 4;
      }
      else {
        task->selected = task->requested;
        task->remaining = task->requested;
      }
      local_4 = 0;
      if (unit_type_array_building[4].slots != 0) {
        puVar6 = (ushort *)&poVar7->field_0x86;
        do {
          poVar5 = (T_object *)0x0;
          if (((*puVar6 != 0) && (poVar4 = object_by_id[*puVar6], (poVar4->flags2 & 1) == 0)) &&
             (poVar4->class != 0)) {
            poVar5 = poVar4;
          }
          if (poVar5 != (T_object *)0x0) {
            bVar1 = poVar5->model;
            if (((task->selected == (uint)bVar1) || (task->remaining == (uint)bVar1)) ||
               (bVar1 == 7)) {
              task->phase = 7;
              return;
            }
            leave_building_slot(poVar7,(int)poVar5);
          }
          puVar6 = puVar6 + 1;
          local_4 = local_4 + 1;
        } while ((int)local_4 < (int)(uint)unit_type_array_building[4].slots);
      }
    case 2:
      acquire_task_selection(tribe,(int)task,3);
      return;
    case 3:
      local_4 = CONCAT31(((B3 *)((uint8_t *)&(local_4) + 1))->v,(char)(poVar7->x >> 8)) & 0xfffffffe;
      local_4 = CONCAT22(PART(local_4,2,2),CONCAT11((char)(poVar7->y >> 8),(undefined1)local_4)) &
                0xfffffeff;
      poVar7 = (T_object *)
               select_computer_person
                         (tribe,task->selected,task->remaining,poVar7->id,1,local_4,0x4a);
      if (poVar7 == (T_object *)0x0) {
        release_selection(tribe,(int)task);
        task->phase = 7;
        return;
      }
      if ((poVar7->flags2 & 0x100000) == 0) {
        poVar7->field_0x7d = poVar7->state;
        empty_unit_function(poVar7);
        poVar7->state = 0xe;
        init_object_state(poVar7);
      }
      task->phase = 4;
      tribe->command_delay = 0x14;
      return;
    case 4:
      set_task_phase(tribe,task,5);
      return;
    case 5:
      if ((tribe->index != poVar7->tribe) || (poVar7->state == 1)) {
        release_selection(tribe,(int)task);
        release_selected_to_idle(tribe);
        task->phase = 7;
        return;
      }
      stage_order(tribe,8,(uint)poVar7->id,0);
      for (ppVar3 = tribe->people; ppVar3 != (T_person *)0x0; ppVar3 = (T_person *)ppVar3->next_in_list)
      {
        if (ppVar3->state == 0xe) {
          ppVar3->flags3 = ppVar3->flags3 | 1;
        }
      }
      release_selection(tribe,(int)task);
      commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
      iVar8 = 0;
      release_people_in_state(tribe,0xe);
      task->phase = 6;
      if (unit_type_array_building[4].slots != 0) {
        puVar6 = (ushort *)&poVar7->field_0x86;
        do {
          poVar5 = (T_object *)0x0;
          if (((*puVar6 != 0) && (poVar4 = object_by_id[*puVar6], (poVar4->flags2 & 1) == 0)) &&
             (poVar4->class != 0)) {
            poVar5 = poVar4;
          }
          if (poVar5 != (T_object *)0x0) {
            bVar1 = poVar5->model;
            if (((task->selected != (uint)bVar1) && (task->remaining != (uint)bVar1)) &&
               (bVar1 != 7)) {
              leave_building_slot(poVar7,(int)poVar5);
            }
          }
          puVar6 = puVar6 + 1;
          iVar8 = iVar8 + 1;
        } while (iVar8 < (int)(uint)unit_type_array_building[4].slots);
        return;
      }
      break;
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
