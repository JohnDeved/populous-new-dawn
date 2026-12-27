#include "../original.h"

// 0049a130
void protect_player_people(void)

{
  uint *puVar1;

  puVar1 = &game_state.tribes[player_tribe].flags;
  *puVar1 = *puVar1 | 0x200000;
  return;
}
