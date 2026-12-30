#include "../original.h"

// 0050bdd0
/* Count an effect down and delete it at 0 */

void count_down_effect(int param_1)

{
  short sVar1;

  *(uint *)(param_1 + 0x10) = *(uint *)(param_1 + 0x10) & 0xffbfffff;
  if ((-1 < *(short *)(param_1 + 0x6c)) &&
     (sVar1 = *(short *)(param_1 + 0x6c) + -1, *(short *)(param_1 + 0x6c) = sVar1, sVar1 < 1)) {
    delete_object(param_1);
  }
  return;
}
