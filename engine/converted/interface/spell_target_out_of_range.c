#include "pointed.h"

// 004ff090
/* Condition: spell in hand and target too far */
int spell_target_out_of_range(void)
{
  return !(game_state.game_flags & 0x20) && on_target() && pointer_tool == SPELL_TOOL &&
         spell_target_allowed(player_tribe, 1, (int8_t)selected_spell, &target_point, 0) == -2;
}
