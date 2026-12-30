#include "demo.h"

// 004b43f0
/* Put the camera where the camera file has it. After its end the original could glide on, but nothing
   sets it in motion */
void apply_demo_camera(void)
{
  enum { TURNS = 4, ZOOMS = 8 };
  T_tribe *tribe = &game_state.tribes[player_tribe];

  if (!(demo_camera.moves & 0xf)) return;
  tribe->camera_x = demo_camera.x;
  tribe->camera_y = demo_camera.y;
  tribe->camera_angle = demo_camera.angle;
  PART(*tribe, 0x34, 2) = demo_camera.zoom >> 3;
  if (demo_camera.moves & TURNS) render_state_flags |= 0x80;
  if (demo_camera.moves & ZOOMS) camera_config(demo_camera.zoom >> 3, 0x400);
}
