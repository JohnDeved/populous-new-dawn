#include "../original.h"

// 0040bac0
/* Test the assault flag */

ushort is_building_attacked(int param_1)

{
  return *(ushort *)(param_1 + 0x9c) & 0x10;
}
