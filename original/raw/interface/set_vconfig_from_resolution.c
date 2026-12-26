#include "../original.h"

// 00416e50
/* Select resolution-specific landscape mesh bounds */

void set_vconfig_from_resolution(T_vconfig_struct *param_1)

{
  ushort uVar1;

  uVar1 = param_1->screen_width;
  if ((uVar1 == 800) && (param_1->screen_height == 600)) {
    param_1->corners[0] = -0xe;
    param_1->corners[2] = 0xe;
    param_1->corners[4] = 0x19;
    param_1->corners[6] = -0x19;
    param_1->corners[1] = -0x10;
    param_1->corners[3] = -0x10;
    param_1->corners[5] = 0x2c;
    param_1->corners[7] = 0x2c;
    return;
  }
  if ((uVar1 == 0x400) && (param_1->screen_height == 0x300)) {
    param_1->corners[0] = -0x10;
    param_1->corners[2] = 0x10;
    param_1->corners[4] = 0x1e;
    param_1->corners[6] = -0x1e;
    param_1->corners[1] = -0x12;
    param_1->corners[3] = -0x12;
    param_1->corners[5] = 0x31;
    param_1->corners[7] = 0x31;
    return;
  }
  if ((uVar1 == 0x500) && (param_1->screen_height == 0x400)) {
    param_1->corners[0] = -0x12;
    param_1->corners[2] = 0x12;
    param_1->corners[4] = 0x20;
    param_1->corners[6] = -0x20;
    param_1->corners[1] = -0x14;
    param_1->corners[3] = -0x14;
    param_1->corners[5] = 0x36;
    param_1->corners[7] = 0x36;
    return;
  }
  param_1->corners[0] = -10;
  param_1->corners[2] = 10;
  param_1->corners[4] = 0x10;
  param_1->corners[1] = -0x10;
  param_1->corners[3] = -0x10;
  param_1->corners[5] = 0x27;
  param_1->corners[6] = -0x10;
  param_1->corners[7] = 0x27;
  return;
}
