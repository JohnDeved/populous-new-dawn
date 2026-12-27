#include "../original.h"

// 004f0f60
/* Advance an object's own animation frame, wrapping at the shared Temple flame length */

void step_flame_frame(int param_1)

{
  byte bVar1;

  bVar1 = *(char *)(param_1 + 0x39) + 1;
  *(byte *)(param_1 + 0x39) = bVar1;
  if ((int)tile_animations[1].frame_count <= (int)(uint)bVar1) {
    *(undefined1 *)(param_1 + 0x39) = 0;
  }
  return;
}
