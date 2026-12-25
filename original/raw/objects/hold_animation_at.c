#include "../original.h"

// 0040cb90
/* Hold the animation at the given frame */

void hold_animation_at(int param_1,undefined1 param_2)

{
  ushort uVar1;

  uVar1 = *(ushort *)(param_1 + 0x35);
  *(undefined1 *)(param_1 + 0x70) = param_2;
  *(ushort *)(param_1 + 0x35) = uVar1 | 0x400;
  *(ushort *)(param_1 + 0x35) = uVar1 & 0xf7ff | 0x400;
  return;
}
