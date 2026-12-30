#include "../original.h"

// 004f5c80
/* Take or keep the selection lock; on success go to the given phase */

void acquire_task_selection(T_tribe *tribe,int param_2,ushort param_3)

{
  int iVar1;
  bool bVar2;

  if ((tribe->computer_flags & 2) == 0) {
    if (*(char *)(param_2 + 0x4f) == '\x14') {
      tribe->computer_flags = tribe->computer_flags | 2;
    }
    else {
      iVar1 = attack_needs_selection(tribe,param_2);
      bVar2 = false;
      if (iVar1 != 0) goto LAB_004f5cfb;
      tribe->computer_flags = tribe->computer_flags | 2;
    }
    tribe->selection_owner = (byte)(((param_2 - (int)tribe) + -0x36) / 0x52);
    bVar2 = true;
  }
  else {
    bVar2 = ((param_2 - (int)tribe) + -0x36) / 0x52 == (uint)tribe->selection_owner;
  }
LAB_004f5cfb:
  if (bVar2) {
    *(ushort *)(param_2 + 0x42) = param_3;
  }
  return;
}
