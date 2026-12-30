#include "../original.h"

// 0049a1f0
/* Set the loss flag of the player; process_outcome acts on it */

void force_loss(void)

{
  uint *puVar1;

  puVar1 = &game_state.tribes[player_tribe].flags;
  *puVar1 = *puVar1 | 0x20000;
  return;
}
