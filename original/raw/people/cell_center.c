#include "../original.h"

// 004d72d0
/* Center point of a cell with its ground height */

void cell_center(ushort param_1,ushort *param_2)

{
  ushort y;
  int iVar1;
  ushort x;
  ushort local_2;

  local_2 = param_1 & 0xfefe;
  x = ((param_1 & 0xfe) + 1) * 0x100;
  y = ((local_2 >> 8) + 1) * 0x100;
  *param_2 = x;
  param_2[1] = y;
  iVar1 = calc_point_height(x,y);
  param_2[2] = (ushort)iVar1;
  return;
}
