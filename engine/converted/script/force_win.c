#include "../original.h"

// 0049a1c0
/* Set the win flag of the player; process_outcome acts on it */

void force_win(void)

{
  uint *puVar1;

  puVar1 = &game_state.tribes[player_tribe].flags;
  *puVar1 = *puVar1 | 0x40000;
  return;
}
