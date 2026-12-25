#include "../original.h"

// 00405090
/* Center a point in its cell */

uint32_t center_in_cell(ushort *param_1)

{
  *param_1 = (*param_1 & 0xfe00) + 0x100;
  param_1[1] = (param_1[1] & 0xfe00) + 0x100;
  return;
}
