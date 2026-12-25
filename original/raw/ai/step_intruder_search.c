#include "../original.h"

// 004c5cf0
/* Task 9: look for enemies in the own territory and start a defence task */

void step_intruder_search(T_tribe *param_1,int param_2)

{
  T_computer_task *pcVar1;
  short sVar2;
  uint uVar3;
  int iVar4;
  int iVar5;
  uint uVar6;

  pcVar1 = param_1->tasks + param_2;
  switch(pcVar1->phase) {
  case 0:
    break;
  default:
    return;
  case 2:
    goto sw_004c5d1a_caseD_2;
  case 3:
    if (*(short *)((int)&pcVar1->remaining + 2) != 0) {
      if (game_state.computer_attributes[param_1->index][0xf] != 0) {
        param_1->computer_flags = param_1->computer_flags | 4;
      }
      param_1->computer_flags = param_1->computer_flags | 8;
      iVar4 = find_free_task(param_1);
      if ((iVar4 != -1) && (iVar5 = can_start_task(param_1,8,0), iVar5 != 0)) {
        set_task(param_1,iVar4,8,(uint)*(ushort *)((int)&pcVar1->remaining + 2),
                 (uint)(ushort)pcVar1->elapsed,0,0);
        summarize_spell_enemies
                  (param_1,param_1->tasks + iVar4,
                   CONCAT22((short)((uint)(iVar4 * 0x52) >> 0x10),(short)pcVar1->elapsed),4,1);
        if (*(short *)&param_1->tasks[iVar4].field_0x22 == 0) {
          free_task(param_1->tasks + iVar4);
        }
      }
    }
    if ((((param_1->computer_flags & 8) == 0) &&
        (param_1->computer_flags = param_1->computer_flags & 0xfffffffb,
        game_state.computer_attributes[param_1->index][0x1f] != 0)) &&
       (iVar4 = find_free_task(param_1), iVar4 != -1)) {
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      uVar3 = uVar6 >> 0xd;
      game_state.random = uVar3 | uVar6 * 0x80000;
      if ((uVar3 & 1) == 0) {
        iVar5 = can_start_task(param_1,0xf,0);
        if (iVar5 != 0) {
          set_task(param_1,iVar4,0xf,0,0,0,2);
        }
      }
      else {
        iVar5 = can_start_task(param_1,0xb,0);
        if (iVar5 != 0) {
          set_task(param_1,iVar4,0xb,0,0,1,2);
          pcVar1->phase = 5;
          return;
        }
      }
    }
    pcVar1->phase = 5;
    return;
  case 5:
    end_selection(param_1,(int)pcVar1);
    free_task(pcVar1);
    return;
  }
  sVar2 = (short)pcVar1->target;
  *(short *)((int)&pcVar1->scratch + 2) = (sVar2 + 1) * sVar2 * 4 + -1;
  *(short *)&pcVar1->scratch = (short)pcVar1->requested;
  pcVar1->phase = 2;
  param_1->computer_flags = param_1->computer_flags & 0xfffffff7;
  *(undefined1 *)((int)&pcVar1->elapsed + 2) = 0x32;
  *(undefined2 *)((int)&pcVar1->remaining + 2) = 0;
  pcVar1->field_0x11 = 0;
  *(undefined2 *)&pcVar1->selected = 0;
  pcVar1->field_0x10 = 0;
sw_004c5d1a_caseD_2:
  iVar4 = search_intruder(param_1,pcVar1);
  if (iVar4 == 2) {
    pcVar1->phase = 3;
    return;
  }
  if (iVar4 < 0xc) {
    return;
  }
  if (iVar4 < 0xe) {
    if (*(short *)((int)&pcVar1->remaining + 2) != 0) {
      return;
    }
    *(undefined2 *)((int)&pcVar1->remaining + 2) = *(undefined2 *)((int)&pcVar1->selected + 2);
    *(short *)&pcVar1->elapsed = (short)pcVar1->remaining;
    pcVar1->phase = 3;
    return;
  }
  return;
}
