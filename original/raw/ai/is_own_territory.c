#include "../original.h"

// 004f3ef0
/* Is own territory */

uint is_own_territory(T_tribe *tribe,int param_2)

{
  return (1 << (tribe->index + 4U & 0x1f) & (uint)*(byte *)(param_2 + 0xf)) != 0;
}
