#include "../interface/menus.h"

enum { SET_UP = 1, RUNNING = 3, LEAVING, ASKED_TO_LEAVE };  // interface_state_3

// 00457a60
/* One picture of the menus before a game: their start, a step, or the way out */
void draw_fe(void)
{
  if (interface_state_3 == LEAVING || interface_state_3 == ASKED_TO_LEAVE) {
    stop_music();
    set_interface_state_3_1();
    return;
  }
  if (interface_state_3 == SET_UP) {
    session_flags &= ~0x800000;
    star_map_flags &= ~0x100;
    level_flags_1 &= ~MENU_OPEN;
    open_front_menu();
    set_interface_state_3(RUNNING);
    stop_all_sounds(1);
    stop_music();
    start_level_music();
  }
  handle_menu_input();
  step_front_menu();
  if (!DAT_0059dee0) draw_main_menu();  // not once another screen is asked for
}
