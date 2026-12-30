#include "../original.h"

// 004f5e50
/* Column and row of one of the 64 map squares of 16 x 16 cells */

void map_square_position(int param_1,int *param_2,int *param_3)

{
  int iVar1;

  iVar1 = (int)(param_1 + (param_1 >> 0x1f & 7U)) >> 3;
  *param_3 = iVar1;
  *param_2 = param_1 + iVar1 * -8;
  return;
}
