#include "../original.h"

// 0041a550
/* Distribute the mana of every active tribe that is not defeated */

void distribute_all_mana(void)

{
  T_tribe *tribe;
  int iVar1;

  tribe = game_state.tribes;
  iVar1 = 4;
  do {
    if ((tribe->defeat_timer == 0) && (tribe->active != 0)) {
      distribute_mana(tribe);
    }
    tribe = tribe + 1;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  return;
}
