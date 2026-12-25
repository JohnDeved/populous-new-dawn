#include "../original.h"

// 00419790
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Put a tribe's camera at its Shaman's cell, or at the map origin without one */

void reset_tribe_camera(T_tribe *tribe)

{
  T_person *ppVar1;
  ushort uVar2;

  if (((byte)game_state.game_flags & 0x20) == 0) {
    tribe->camera_x = 0;
    tribe->camera_y = 0;
    *(undefined2 *)&tribe->field_0x28 = 0;
    tribe->camera_angle = 0x100;
  }
  _render_state_flags = _render_state_flags | 0x80;
  ppVar1 = tribe->shaman;
  if (ppVar1 != (T_person *)0x0) {
    uVar2 = ppVar1->y;
    tribe->camera_x = ppVar1->x;
    tribe->camera_y = uVar2;
    *(short *)&tribe->field_0x28 = ppVar1->height;
  }
  tribe->camera_x = tribe->camera_x - (tribe->camera_x & 0x1ff);
  uVar2 = tribe->camera_y - (tribe->camera_y & 0x1ff);
  tribe->camera_y = uVar2;
  tribe->camera_y = uVar2 + 0x100;
  return;
}
