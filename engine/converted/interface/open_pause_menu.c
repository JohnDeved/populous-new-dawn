#include "menus.h"

// 00458060
/* Open the menu over the game and pause, remembering an earlier pause */
void open_pause_menu(void)
{
  if (window_is_open(2) || load_level_flags & 0x8000000 || level_flags_1 & MENU_OPEN) return;
  level_flags_1 |= MENU_OPEN;
  open_menu(PAUSE_MENU);
  if (!(session_flags & 8)) {
    was_paused = session_flags & 2 && !(level_flags_1 & 0x10000000);
    if (!was_paused) change_display_setting(10, player_tribe, 1);
  }
  was_without_panel = (session_flags & 4) != 0;
  if (was_without_panel) return;
  session_flags |= 4;
  set_view_size(_DAT_0089c6c3, 1);
}
