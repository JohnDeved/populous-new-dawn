#include "../original.h"

// 004bb230
/* Point 2688 high above the tribe's last casting cell */

void tribe_sky_point(char param_1,short *param_2)

{
  ushort uVar1;
  byte bStack_1;

  uVar1 = game_state.tribes[param_1].cast_cell;
  bStack_1 = (byte)(uVar1 >> 8) & 0xfe;
  param_2[2] = 0xa80;
  *param_2 = ((uVar1 & 0xfe) + 1) * 0x100;
  param_2[1] = (bStack_1 + 1) * 0x100;
  return;
}
