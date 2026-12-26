#include "../original.h"

// 00486330
/* Level number of a level table index; index 99 reads a separate byte */

ushort get_level_number(int param_1)

{
  if (param_1 != 99) {
    return level_table[param_1 * 0x18 + 0x4c];
  }
  return level_table[0x308];
}
