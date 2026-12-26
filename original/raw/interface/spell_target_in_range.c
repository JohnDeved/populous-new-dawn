#include "pointed.h"

// 004fefe0
/* Condition: spell in hand and target allowed */
int spell_target_in_range(void)
{
  return !(game_state.game_flags & 0x20) && on_target() && pointer_tool == SPELL_TOOL &&
         spell_target_allowed(player_tribe, 1, (int8_t)selected_spell, &target_point, 1) > 0;
}
