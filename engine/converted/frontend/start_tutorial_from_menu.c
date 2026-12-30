#include "../interface/menus.h"

// 004c5a40
/* Yes to the tutorial, and its row in the main menu */
void start_tutorial_from_menu(void)
{
  start_tutorial();
  game_was_picked = 1;
  set_interface_state_2_3(2);
}
