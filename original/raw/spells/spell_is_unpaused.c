#include "../original.h"

// 004c2ba0
/* True for a spell other than 0 whose charging is not paused by the tribe */

undefined1 spell_is_unpaused(int param_1,int param_2)

{
  undefined1 uVar1;

  uVar1 = 0;
  if ((param_2 != 0) &&
     ((game_state.profiles[param_1].paused_spells & 1 << ((char)param_2 - 1U & 0x1f)) == 0)) {
    uVar1 = 1;
  }
  return uVar1;
}
