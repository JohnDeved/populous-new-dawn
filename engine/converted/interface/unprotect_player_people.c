#include "../original.h"

// 0049a160
void unprotect_player_people(void)

{
  uint *puVar1;

  puVar1 = &game_state.tribes[player_tribe].flags;
  *puVar1 = *puVar1 & 0xffdfffff;
  return;
}
