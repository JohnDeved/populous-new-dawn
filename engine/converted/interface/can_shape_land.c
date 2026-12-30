#include "pointed.h"

// 004feef0
/* Condition: land is being shaped and there is ground under the pointer */
int can_shape_land(void)
{
  return game_state.game_flags & 0x20 && ground_cell & 0x10000 &&
         (pointer_tool == NO_TOOL || pointer_tool == SPELL_TOOL);
}
