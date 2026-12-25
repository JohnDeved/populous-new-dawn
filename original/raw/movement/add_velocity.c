#include "../original.h"

// 004e94f0
/* Add a speed along a heading to a velocity */

uint32_t add_velocity(short *param_1,int param_2,uint param_3)

{
  int iVar1;

  iVar1 = (param_3 & 0x7ff) * 4;
  *param_1 = *param_1 + (short)((uint)(*(int *)(maybe_sin + iVar1) * param_2) >> 0x10);
  param_1[2] = param_1[2] + (short)((uint)(*(int *)(maybe_cos + iVar1) * param_2) >> 0x10);
  return;
}
