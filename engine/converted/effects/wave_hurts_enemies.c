#include "../original.h"

// 0050c830
/* Let the wave hurt and scare other tribes */

void wave_hurts_enemies(int param_1)

{
  *(uint *)(param_1 + 0x76) = *(uint *)(param_1 + 0x76) | 2;
  return;
}
