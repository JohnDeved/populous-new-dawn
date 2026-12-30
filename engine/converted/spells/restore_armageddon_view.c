#include "../original.h"

// 004776c0
/* Lock input and set the camera again when a running Armageddon is resumed */

void restore_armageddon_view(void)

{
  if (((game_state.game_flags & 2) != 0) && (game_state.armageddon != (T_object *)0x0)) {
    game_state.game_flags = game_state.game_flags | 2;
    level_flags_2 = level_flags_2 | 0x2500000;
    request_camera_focus(&(game_state.armageddon)->x,0xffffffff,1);
    vconfig_index_start = 0;
    DAT_0089c6eb = 0;
    if (draw_mode == 2) {
      set_world_view_at_once(0);
    }
    change_display_setting(0xc,0,1);
    change_display_setting(8,0,1);
    change_display_setting(10,(short)player_tribe,0);
    lock_input(0x20);
  }
  return;
}
