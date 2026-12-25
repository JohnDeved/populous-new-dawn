#include "../original.h"

// 0050c820
/* Let the wave convert wild people */

void wave_converts_wild(int param_1)

{
  *(uint *)(param_1 + 0x76) = *(uint *)(param_1 + 0x76) | 1;
  return;
}
