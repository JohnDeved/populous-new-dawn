#include "../original.h"

// 004f6440
/* Release the selection lock of a task */

void release_selection(T_tribe *tribe,int param_2)

{
  if (((param_2 - (int)tribe) + -0x36) / 0x52 == (uint)tribe->selection_owner) {
    tribe->computer_flags = tribe->computer_flags & 0xfffffffd;
    tribe->selection_owner = 10;
  }
  return;
}
