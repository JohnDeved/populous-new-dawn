#include "../original.h"

// 004e6550
/* Start a task that sends guards or patrols for up to four guard entries */

void request_marker_task(T_tribe *param_1,int param_2,undefined4 param_3,undefined4 param_4,
                        undefined4 param_5,undefined1 param_6)

{
  int iVar1;
  int index;
  int *piVar2;
  int *piVar3;
  int iVar4;
  int local_10 [4];

  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0x18,0,0,0,0);
    local_10[0] = param_2;
    local_10[1] = param_3;
    local_10[2] = param_4;
    local_10[3] = param_5;
    iVar4 = 0;
    piVar3 = &param_1->tasks[index].remaining;
    piVar2 = local_10;
    do {
      *(short *)piVar3 = -1;
      iVar1 = *piVar2;
      if (iVar1 != -1) {
        *(short *)piVar3 = (short)(char)param_1->guard_entries[iVar1 * 8];
        *(short *)(piVar3 + 2) = (short)(char)param_1->guard_entries[iVar1 * 8 + 1];
        param_1->tasks[index].shares[iVar4 + -0x30] = param_1->guard_entries[iVar1 * 8 + 2];
        param_1->tasks[index].shares[iVar4 + -0x2c] = param_1->guard_entries[iVar1 * 8 + 3];
        param_1->tasks[index].shares[iVar4 + -0x28] = param_1->guard_entries[iVar1 * 8 + 4];
        param_1->tasks[index].shares[iVar4 + -0x24] = param_1->guard_entries[iVar1 * 8 + 5];
      }
      piVar3 = (int *)((int)piVar3 + 2);
      piVar2 = piVar2 + 1;
      iVar4 = iVar4 + 1;
    } while (piVar2 < &stack0x00000000);
    param_1->tasks[index].field_0x29 = 0;
    param_1->tasks[index].field_0x2a = param_6;
    param_1->tasks[index].scratch = -1;
  }
  return;
}
