#include "../original.h"

// 0049d9b0
/* Take a building in hand */

void click_building_button(int param_1)

{
  if ((((PART(held_input_flags,1,1) & 4) == 0) && (draw_mode != 2)) && ((PART(session_flags,3,1) & 6) == 0))
  {
    choose_building_button(*(undefined4 *)(param_1 + 99));
    enter_building_placement();
    set_tribe_command(player_tribe,0x7a,0,0);
  }
  return;
}
