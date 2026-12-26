#include "../original.h"

// 0041a500
/* Add mana that is paid out over many turns, and set the wait to 1000 turns (50 in network games)
    */

void add_slow_mana(char param_1,int param_2)

{
  int *piVar1;
  int iVar2;

  iVar2 = (int)param_1;
  piVar1 = &game_state.tribes[iVar2].mana_pending;
  *piVar1 = *piVar1 + param_2;
  if (((byte)session_flags & 8) == 0) {
    game_state.tribes[iVar2].mana_release_delay = 1000;
    return;
  }
  game_state.tribes[iVar2].mana_release_delay = 0x32;
  return;
}
