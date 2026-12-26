#include "../interface/menus.h"

enum { TUTORIAL = 79 };

// 004c3730
/* Esc in the main menu: back to the star map or the level, unless the player has quit */
void leave_main_menu(void)
{
  if (typed_text) {
    drop_typed_text();
    return;
  }
  int quit = load_level_flags & 0x80000;
  if (!(game_state.game_flags & 1) && !quit) {
    set_interface_state_2_3(10);
    return;
  }
  if (level_number <= 0 || level_number == 0x36 || session_flags & 0x6000000 || quit) return;
  level_number = level_number_1b;
  if (level_number == TUTORIAL) load_level_flags |= 0x4000000;
  else load_level_flags &= ~0x4000000;
  set_interface_state_2_3(2);
}
