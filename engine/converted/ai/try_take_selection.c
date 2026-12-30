#include "../original.h"

// 004f63a0
/* Take the selection lock without changing the phase */

uint try_take_selection(T_tribe *tribe,int param_2)

{
  int iVar1;

  if ((tribe->computer_flags & 2) != 0) {
    return ((param_2 - (int)tribe) + -0x36) / 0x52 == (uint)tribe->selection_owner;
  }
  if (*(char *)(param_2 + 0x4f) == '\x14') {
    tribe->computer_flags = tribe->computer_flags | 2;
    tribe->selection_owner = (byte)(((param_2 - (int)tribe) + -0x36) / 0x52);
    return true;
  }
  iVar1 = attack_needs_selection(tribe,param_2);
  if (iVar1 != 0) {
    return false;
  }
  tribe->computer_flags = tribe->computer_flags | 2;
  tribe->selection_owner = (byte)(((param_2 - (int)tribe) + -0x36) / 0x52);
  return true;
}
