#include "../original.h"

// 0040ab20
/* Call 0047a550 with mode 7 (T_building placement) for the player */

void enter_building_placement(void)

{
  set_pointer_tool(7,game_state.tribes + player_tribe);
  return;
}
