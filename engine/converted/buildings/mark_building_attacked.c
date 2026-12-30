#include "../original.h"

// 0040bae0
/* Set the assault flag */

void mark_building_attacked(int param_1)

{
  *(byte *)(param_1 + 0x9c) = *(byte *)(param_1 + 0x9c) | 0x10;
  return;
}
