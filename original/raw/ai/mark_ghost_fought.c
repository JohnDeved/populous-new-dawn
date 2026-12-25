#include "../original.h"

// 004f2a50
/* Record that a ghost has entered a fight (bit 0x200 of tribe 0's flags) */

void mark_ghost_fought(void)

{
  game_state.tribes[0].flags = game_state.tribes[0].flags | 0x200;
  return;
}
