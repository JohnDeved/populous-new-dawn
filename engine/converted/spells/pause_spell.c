#include "../original.h"

// 004c2c10
/* Stop charging a spell */

void pause_spell(int param_1,char param_2)

{
  uint *puVar1;

  puVar1 = &game_state.profiles[param_1].paused_spells;
  *puVar1 = *puVar1 | 1 << (param_2 - 1U & 0x1f);
  return;
}
