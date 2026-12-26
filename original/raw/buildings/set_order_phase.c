#include "../original.h"

// 004958d0
/* Start a phase of the current order task */

void set_order_phase(int param_1,undefined1 param_2)

{
  *(byte *)(param_1 + 0x76) = *(byte *)(param_1 + 0x76) | 0x10;
  *(undefined1 *)(param_1 + 0xa8) = param_2;
  return;
}
