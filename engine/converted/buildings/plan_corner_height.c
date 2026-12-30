#include "../original.h"

// 004043f0
/* Height a ground corner of a plan must get; dock corners get 0 */

int plan_corner_height(int param_1,int param_2)

{
  int iVar1;

  iVar1 = (int)*(short *)(param_1 + 0x41);
  if (((0xc < *(byte *)(param_1 + 0x9e)) && (*(byte *)(param_1 + 0x9e) < 0xf)) &&
     ((*(byte *)(param_2 + 6) & 0x80) != 0)) {
    iVar1 = 0;
  }
  return iVar1;
}
