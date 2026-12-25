#include "../original.h"

// 00419790
/* Put a tribe's camera at its Shaman's cell, or at the map origin without one */

void reset_tribe_camera(T_tribe *tribe)

{
  T_person *shaman;

  if (((byte)game_state.game_flags & 0x20) == 0) {
    tribe->camera_x = 0;
    tribe->camera_y = 0;
    *(undefined2 *)&tribe->field_0x28 = 0;
    tribe->camera_angle = 0x100;
  }
  render_state_flags = render_state_flags | 0x80;
  shaman = tribe->shaman;
  if (shaman != (T_person *)0x0) {
    tribe->camera_x = shaman->x;
    tribe->camera_y = shaman->y;
    *(short *)&tribe->field_0x28 = shaman->height;
  }
  tribe->camera_x = tribe->camera_x - (tribe->camera_x & 0x1ff);
  tribe->camera_y = tribe->camera_y - (tribe->camera_y & 0x1ff) + 0x100;
}
