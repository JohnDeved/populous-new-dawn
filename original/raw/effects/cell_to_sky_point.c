#include "../original.h"

// 004badd0
/* Centre of a cell, used as the start of a spell from the sky */

void cell_to_sky_point(ushort param_1,short *param_2)

{
  byte bStack_1;

  bStack_1 = (byte)(param_1 >> 8) & 0xfe;
  *param_2 = ((param_1 & 0xfe) + 1) * 0x100;
  param_2[1] = (bStack_1 + 1) * 0x100;
  return;
}
