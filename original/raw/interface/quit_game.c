#include "menus.h"

// 00458630
/* Yes to: quit the game. To the main menu */
void quit_game(void)
{
  load_level_flags |= 0x80000;
  if (!(level_flags_1 & MENU_OPEN)) return;
  stop_sounds_at_once();
  leave_pause_menu();
  set_interface_state_2_3(7);
}
