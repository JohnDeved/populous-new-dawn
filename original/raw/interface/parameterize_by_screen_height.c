#include "../original.h"

// 0044a210
/* Parameterize tab height at allocation and project the saved height on each display */

int parameterize_by_screen_height(int param_1)

{
  int iVar1;

  iVar1 = (int)((short)screen_height / 2) + (short)screen_height * param_1;
  return (int)(iVar1 + (iVar1 >> 0x1f & 0xffffU)) >> 0x10;
}
