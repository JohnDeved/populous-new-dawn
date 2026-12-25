#include "pointed.h"

// 004ff030
/* Condition: a spell for shaping land is in hand and may be cast here */
int shaping_spell_allowed(void)
{
  return game_state.game_flags & 0x20 && on_target() && pointer_tool == SPELL_TOOL &&
         spell_target_allowed(player_tribe, 1, (int8_t)selected_spell, &target_point, 1) > 0;
}
