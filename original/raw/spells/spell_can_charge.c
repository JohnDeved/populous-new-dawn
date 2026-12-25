#include "../original.h"

// 004c2ca0
/* False for special spells unless game flag 0x100 is set */

undefined4 spell_can_charge(int param_1)

{
  if ((spell_table[param_1].kind == 2) && ((PART(game_state.game_flags,1,1) & 1) == 0)) {
    return 0;
  }
  return 1;
}
