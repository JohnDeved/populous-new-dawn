#include "../original.h"

// 00451370
/* Whether a window (2 encyclopaedia) is open */

ushort window_is_open(int param_1)

{
  return *(ushort *)((uint8_t *)&DAT_005a219c + param_1 * 0x1e) & 0x100;
}
