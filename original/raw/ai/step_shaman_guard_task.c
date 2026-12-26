#include "../original.h"

// 004d04c0
/* Task 28: people guard the Shaman */

void step_shaman_guard_task(T_tribe *param_1,int param_2)

{
  T_computer_task *task;
  byte bVar1;
  undefined2 uVar2;
  int iVar3;
  T_object *poVar4;
  char cVar5;
  undefined4 uVar6;
  ushort *puVar7;
  short sVar8;
  undefined2 unaff_retaddr;

  task = param_1->tasks + param_2;
  switch(task->phase) {
  case 0:
    task->scratch = 0;
    *(undefined1 *)((int)&task->elapsed + 2) = 0;
    task->phase = 2;
    iVar3 = count_shaman_guards(param_1);
    *(short *)&task->selected = (short)((int)((uint)task->shares[0] * task->target) / 100);
    *(short *)((int)&task->selected + 2) =
         (short)((int)((uint)task->shares[1] * task->target) / 100);
    *(short *)((int)&task->remaining + 2) =
         (short)((int)((uint)task->shares[2] * task->target) / 100);
    *(short *)&task->elapsed = (short)((int)((uint)task->shares[3] * task->target) / 100);
    *(short *)&task->remaining = (short)((int)((uint)task->shares[4] * task->target) / 100);
    if (task->target <= iVar3) {
      task->phase = 6;
      return;
    }
    task->target = task->target - iVar3;
    if (iVar3 == 0) {
LAB_004d05ad:
      if (iVar3 != 0) {
        do {
          sVar8 = *(short *)((int)&task->remaining + 2);
          if (sVar8 == 0) break;
          iVar3 = iVar3 + -1;
          *(short *)((int)&task->remaining + 2) = sVar8 + -1;
        } while (iVar3 != 0);
        goto LAB_004d05c4;
      }
    }
    else {
      do {
        sVar8 = (short)task->selected;
        if (sVar8 == 0) break;
        iVar3 = iVar3 + -1;
        *(short *)&task->selected = sVar8 + -1;
      } while (iVar3 != 0);
      if (iVar3 != 0) {
        do {
          sVar8 = (short)task->elapsed;
          if (sVar8 == 0) break;
          iVar3 = iVar3 + -1;
          *(short *)&task->elapsed = sVar8 + -1;
        } while (iVar3 != 0);
        goto LAB_004d05ad;
      }
LAB_004d05c4:
      if (iVar3 == 0) goto sw_004d04ea_caseD_2;
      do {
        sVar8 = (short)task->remaining;
        if (sVar8 == 0) break;
        iVar3 = iVar3 + -1;
        *(short *)&task->remaining = sVar8 + -1;
      } while (iVar3 != 0);
    }
    while ((iVar3 != 0 && (sVar8 = *(short *)((int)&task->selected + 2), sVar8 != 0))) {
      iVar3 = iVar3 + -1;
      *(short *)((int)&task->selected + 2) = sVar8 + -1;
    }
  case 2:
sw_004d04ea_caseD_2:
    acquire_task_selection(param_1,(int)task,3);
    break;
  case 3:
    uVar6 = 0xffffffff;
    sVar8 = 0;
    uVar2 = computer_base_cell(param_1);
    do {
      bVar1 = *(byte *)((int)&task->elapsed + 2);
      if (5 < bVar1) break;
      cVar5 = bVar1 + 1;
      *(char *)((int)&task->elapsed + 2) = cVar5;
      switch(cVar5) {
      case '\x01':
        uVar6 = 2;
        sVar8 = (short)task->selected;
        break;
      case '\x02':
        uVar6 = 3;
        sVar8 = *(short *)((int)&task->selected + 2);
        break;
      case '\x03':
        uVar6 = 6;
        sVar8 = (short)task->remaining;
        break;
      case '\x04':
        uVar6 = 4;
        sVar8 = *(short *)((int)&task->remaining + 2);
        break;
      case '\x05':
        uVar6 = 5;
        sVar8 = (short)task->elapsed;
      }
    } while (sVar8 == 0);
    if (((sVar8 != 0) &&
        (iVar3 = select_computer_people
                           (param_1,uVar6,uVar6,0xffffffff,1,CONCAT22(unaff_retaddr,uVar2),0,sVar8,
                            selected_people), iVar3 != 0)) &&
       (task->scratch = task->scratch + iVar3, 0 < iVar3)) {
      puVar7 = selected_people + 1;
      do {
        poVar4 = object_by_id[*puVar7];
        if ((poVar4->flags2 & 0x100000) == 0) {
          poVar4->field_0x7d = poVar4->state;
          empty_unit_function(poVar4);
          poVar4->state = 0xe;
          init_object_state(poVar4);
        }
        puVar7 = puVar7 + 2;
        iVar3 = iVar3 + -1;
      } while (iVar3 != 0);
    }
    if (*(char *)((int)&task->elapsed + 2) == '\x06') {
      iVar3 = task->target - task->scratch;
      if (((0 < iVar3) &&
          (iVar3 = select_computer_people
                             (param_1,0xffffffff,0xffffffff,0xffffffff,1,
                              CONCAT22(unaff_retaddr,uVar2),0,iVar3,selected_people), iVar3 != 0))
         && (task->scratch = task->scratch + iVar3, 0 < iVar3)) {
        puVar7 = selected_people + 1;
        do {
          poVar4 = object_by_id[*puVar7];
          if ((poVar4->flags2 & 0x100000) == 0) {
            poVar4->field_0x7d = poVar4->state;
            empty_unit_function(poVar4);
            poVar4->state = 0xe;
            init_object_state(poVar4);
          }
          puVar7 = puVar7 + 2;
          iVar3 = iVar3 + -1;
        } while (iVar3 != 0);
      }
      if (task->scratch == 0) {
        task->phase = 6;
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
    poVar4 = tribe_get_shaman(param_1);
    if (poVar4 != (T_object *)0x0) {
      stage_order(param_1,0x1e,CONCAT22((short)((uint)poVar4 >> 0x10),poVar4->id),0);
      release_selection(param_1,(int)task);
      commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(param_1,0xe);
    }
    task->phase = 6;
    return;
  case 6:
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  return;
}
