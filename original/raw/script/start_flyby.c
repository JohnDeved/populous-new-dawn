#include "../original.h"

// 00448ee0
/* Start the flyby after 6 measuring frames and lock input */

void start_flyby(void)

{
  if (((byte)demo_flags & 0x10) == 0) {
    request_frame_limit(1);
    PART(game_state,838234,1) = 0;
    PART(game_state,838236,1) = 6;
    PART(game_state,838239,1) = PART(game_state,838239,1) & 0x3f | 1;
    lock_input(0x40);
    level_flags_1 = level_flags_1 & 0xffffffdf;
    if (((draw_mode == 2) || (world_view_step != 0)) && (opening_camera_kind != 1)) {
      world_view_step = 0;
      DAT_0089ce35 = 0;
      DAT_005fe420 = 0;
      DAT_0089ce34 = 0;
      FUN_0041cdc0((int)(short)game_state.tribes[player_tribe].camera_angle);
      DAT_0089c6eb = 0;
      set_world_view_at_once(0);
    }
  }
  return;
}
