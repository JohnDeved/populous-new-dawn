#include "../original.h"

// 004ba600
/* Round a height to a multiple of 64 between 64 and 1024 */

uint round_ground_height(uint param_1)

{
  uint uVar1;

  uVar1 = param_1 + 0x3f & 0xffffffc0;
  if ((int)(param_1 - (param_1 & 0xffffffc0)) <= (int)(uVar1 - param_1)) {
    uVar1 = param_1 & 0xffffffc0;
  }
  if ((int)uVar1 < 0x40) {
    uVar1 = 0x40;
  }
  if (0x400 < (int)uVar1) {
    uVar1 = 0x400;
  }
  return uVar1;
}
