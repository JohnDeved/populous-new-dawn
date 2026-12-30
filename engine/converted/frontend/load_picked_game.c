#include "saves.h"

// 004c4300
/* Menu 3: Load */
void load_picked_game(void)
{
  int found = load_game(chosen_slot(LOAD_MENU));
  if (!found) return;
  load_level_flags &= ~0x4000000;
  clear_outcome();
  set_interface_state_2_3(found == 2 ? 10 : 2);
  if (level_flags_1 & MENU_OPEN) leave_pause_menu();
  else if (star_map_flags & 0x100) close_star_map_menu();
  else DAT_00749c78 = 1;
}
