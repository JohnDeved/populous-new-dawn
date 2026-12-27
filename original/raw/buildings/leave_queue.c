#include "../original.h"

// 00409bb0
/* Rebuild the queue and clear the link of a person */

void leave_queue(int param_1,T_building *param_2)

{
  prune_building_queue(param_2);
  *(undefined2 *)(param_1 + 0x85) = 0;
  *(uint *)(param_1 + 0x14) = *(uint *)(param_1 + 0x14) & 0xffffffdf;
  return;
}
