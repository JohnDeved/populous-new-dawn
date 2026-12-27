#include "../original.h"

// 00461d40
/* Distance of two map bytes around the edge */

int byte_distance_wrapped(int param_1,int param_2)

{
  int iVar1;

  iVar1 = param_2 - param_1;
  if (iVar1 < 0) {
    iVar1 = param_1 - param_2;
  }
  if (0x80 < iVar1) {
    iVar1 = 0x100 - iVar1;
  }
  return iVar1;
}
