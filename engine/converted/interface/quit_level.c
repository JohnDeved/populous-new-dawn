#include "menus.h"

// 00458570
/* Yes to: quit the level. To the star map, or to the main menu from a single level */
void quit_level(void)
{
  leave_pause_menu();
  stop_sounds_at_once();
  if (game_state.game_flags & 1) {
    set_interface_state_2_3(7);
    return;
  }
  star_map_flags = 0;
  session_flags |= 0x4000000;
  unlock_next_levels(1);
}
