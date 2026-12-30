#include "../original.h"

// 004cf4c0
/* Task 26: send people to worship at the Stone Head near a marker. Keeps the selection lock while
   it finds nobody */

void step_worship_task(T_tribe *param_1,int param_2)

{
  undefined1 *puVar1;
  T_computer_task *task;
  ushort uVar2;
  T_object *poVar3;
  int iVar4;
  char cVar5;
  undefined4 uVar6;
  ushort *puVar7;
  short sVar8;
  undefined2 unaff_retaddr;

  task = param_1->tasks + param_2;
  switch(task->phase) {
  case 0:
    task->scratch = 0;
    task->field_0x12 = 0;
    *(short *)&task->selected = (short)task->requested;
    task->phase = 2;
    poVar3 = (T_object *)find_stone_head_at_marker((int)(short)task->selected);
    if (poVar3 == (T_object *)0x0) {
      task->phase = 6;
      return;
    }
    iVar4 = is_stone_head_on(param_1,poVar3);
    if (iVar4 == 0) {
      task->phase = 6;
      return;
    }
    iVar4 = count_worshippers(param_1,poVar3);
    *(short *)((int)&task->selected + 2) =
         (short)((int)((uint)task->shares[0] * task->target) / 100);
    *(short *)&task->remaining = (short)((int)((uint)task->shares[1] * task->target) / 100);
    *(short *)&task->elapsed = (short)((int)((uint)task->shares[2] * task->target) / 100);
    *(short *)((int)&task->elapsed + 2) = (short)((int)((uint)task->shares[3] * task->target) / 100)
    ;
    *(short *)((int)&task->remaining + 2) =
         (short)((int)((uint)task->shares[4] * task->target) / 100);
    puVar1 = &task->field_0x10;
    if (task->shares[5] == 0) {
      *(undefined2 *)puVar1 = 0;
    }
    else {
      *(undefined2 *)puVar1 = 1;
    }
    if (task->target <= iVar4) {
      task->phase = 6;
      return;
    }
    task->target = task->target - iVar4;
    if (iVar4 == 0) {
LAB_004cf609:
      if (iVar4 != 0) {
        do {
          sVar8 = *(short *)((int)&task->elapsed + 2);
          if (sVar8 == 0) break;
          iVar4 = iVar4 + -1;
          *(short *)((int)&task->elapsed + 2) = sVar8 + -1;
        } while (iVar4 != 0);
        goto LAB_004cf620;
      }
LAB_004cf637:
      if (iVar4 == 0) goto sw_004cf4ea_caseD_2;
      do {
        sVar8 = *(short *)((int)&task->remaining + 2);
        if (sVar8 == 0) break;
        iVar4 = iVar4 + -1;
        *(short *)((int)&task->remaining + 2) = sVar8 + -1;
      } while (iVar4 != 0);
    }
    else {
      do {
        if (*(short *)puVar1 == 0) break;
        iVar4 = iVar4 + -1;
        *(short *)puVar1 = *(short *)puVar1 + -1;
      } while (iVar4 != 0);
      if (iVar4 != 0) {
        do {
          sVar8 = *(short *)((int)&task->selected + 2);
          if (sVar8 == 0) break;
          iVar4 = iVar4 + -1;
          *(short *)((int)&task->selected + 2) = sVar8 + -1;
        } while (iVar4 != 0);
        goto LAB_004cf609;
      }
LAB_004cf620:
      if (iVar4 != 0) {
        do {
          sVar8 = (short)task->elapsed;
          if (sVar8 == 0) break;
          iVar4 = iVar4 + -1;
          *(short *)&task->elapsed = sVar8 + -1;
        } while (iVar4 != 0);
        goto LAB_004cf637;
      }
    }
    while ((iVar4 != 0 && (sVar8 = (short)task->remaining, sVar8 != 0))) {
      iVar4 = iVar4 + -1;
      *(short *)&task->remaining = sVar8 + -1;
    }
  case 2:
sw_004cf4ea_caseD_2:
    acquire_task_selection(param_1,(int)task,3);
    break;
  case 3:
    uVar6 = 0xffffffff;
    sVar8 = 0;
    uVar2 = level_header.markers[(short)task->selected];
    do {
      if (6 < (byte)task->field_0x12) break;
      cVar5 = task->field_0x12 + 1;
      task->field_0x12 = cVar5;
      switch(cVar5) {
      case '\x01':
        uVar6 = 2;
        sVar8 = *(short *)((int)&task->selected + 2);
        break;
      case '\x02':
        uVar6 = 3;
        sVar8 = (short)task->remaining;
        break;
      case '\x03':
        uVar6 = 6;
        sVar8 = *(short *)((int)&task->remaining + 2);
        break;
      case '\x04':
        uVar6 = 4;
        sVar8 = (short)task->elapsed;
        break;
      case '\x05':
        uVar6 = 5;
        sVar8 = *(short *)((int)&task->elapsed + 2);
        break;
      case '\x06':
        if (((*(short *)&task->field_0x10 != 0) &&
            (poVar3 = tribe_get_shaman(param_1), poVar3 != (T_object *)0x0)) &&
           (iVar4 = person_task(poVar3), iVar4 == 0)) {
          if ((poVar3->flags2 & 0x100000) == 0) {
            poVar3->field_0x7d = poVar3->state;
            empty_unit_function(poVar3);
            poVar3->state = 0xe;
            init_object_state(poVar3);
          }
          task->scratch = task->scratch + 1;
        }
        sVar8 = 0;
        uVar6 = 7;
      }
    } while (sVar8 == 0);
    if (((sVar8 != 0) &&
        (iVar4 = select_computer_people
                           (param_1,uVar6,uVar6,0xffffffff,1,CONCAT22(unaff_retaddr,uVar2),0x40,
                            sVar8,selected_people), iVar4 != 0)) &&
       (task->scratch = task->scratch + iVar4, 0 < iVar4)) {
      puVar7 = selected_people + 1;
      do {
        poVar3 = object_by_id[*puVar7];
        if ((poVar3->flags2 & 0x100000) == 0) {
          poVar3->field_0x7d = poVar3->state;
          empty_unit_function(poVar3);
          poVar3->state = 0xe;
          init_object_state(poVar3);
        }
        puVar7 = puVar7 + 2;
        iVar4 = iVar4 + -1;
      } while (iVar4 != 0);
    }
    if (task->field_0x12 == '\a') {
      iVar4 = task->target - task->scratch;
      if (((0 < iVar4) &&
          (iVar4 = select_computer_people
                             (param_1,0xffffffff,0xffffffff,0xffffffff,1,
                              CONCAT22(unaff_retaddr,uVar2),0,iVar4,selected_people), iVar4 != 0))
         && (task->scratch = task->scratch + iVar4, 0 < iVar4)) {
        puVar7 = selected_people + 1;
        do {
          poVar3 = object_by_id[*puVar7];
          if ((poVar3->flags2 & 0x100000) == 0) {
            poVar3->field_0x7d = poVar3->state;
            empty_unit_function(poVar3);
            poVar3->state = 0xe;
            init_object_state(poVar3);
          }
          puVar7 = puVar7 + 2;
          iVar4 = iVar4 + -1;
        } while (iVar4 != 0);
      }
      if (task->scratch == 0) {
        task->phase = 0;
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
    iVar4 = find_stone_head_at_marker((int)(short)task->selected);
    if (iVar4 != 0) {
      stage_order(param_1,0x1b,CONCAT22((short)((uint)iVar4 >> 0x10),*(undefined2 *)(iVar4 + 0x24)),
                  0);
      release_selection(param_1,(int)task);
      commit_person_orders(param_1,0xffffffff,0xffffffff,0xffffffff);
      release_people_in_state(param_1,0xe);
    }
    iVar4 = task->target - task->scratch;
    if (iVar4 == 0) {
      task->phase = 6;
      return;
    }
    task->target = iVar4;
    task->phase = 0;
    end_selection(param_1,(int)task);
    return;
  case 6:
    end_selection(param_1,(int)task);
    free_task(task);
    return;
  }
  return;
}
