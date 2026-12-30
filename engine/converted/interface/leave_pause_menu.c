#include "menus.h"

// 00458710
/* Back from the menu over the game; keeps an earlier pause */
void leave_pause_menu(void)
{
  if (typed_text) {
    drop_typed_text();
    return;
  }
  if (!(level_flags_1 & MENU_OPEN)) return;
  level_flags_1 &= ~MENU_OPEN;
  forget_input();
  if (!(session_flags & 8) && !was_paused) change_display_setting(10, player_tribe, 0);
  if (was_without_panel) return;
  session_flags &= ~4;
  set_view_size(_DAT_0089c6c3, 1);
}
