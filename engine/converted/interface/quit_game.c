#include "menus.h"

// 00458630
/* Yes to: quit the game. To the main menu, from the menu over the game or over the star map */
void quit_game(void)
{
  load_level_flags |= 0x80000;
  if (!(level_flags_1 & MENU_OPEN) && !(star_map_flags & 0x100)) return;
  stop_sounds_at_once();
  if (level_flags_1 & MENU_OPEN) leave_pause_menu();
  else close_star_map_menu();
  set_interface_state_2_3(7);
}
