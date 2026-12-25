#include "../original.h"

// 004de7f0
/* Show the real tribe at once */

uint32_t drop_spy_disguise(int param_1)

{
  *(char *)(param_1 + 0xb2) = *(char *)(param_1 + 0x2f) << 6;
  return;
}
