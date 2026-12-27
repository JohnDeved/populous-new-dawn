#include "../original.h"

// 004c30e0
/* Call 0047a550 with mode 13 (spell targeting) for the player */

void enter_spell_placement(void)

{
  set_pointer_tool(0xd,game_state.tribes + player_tribe);
  return;
}
