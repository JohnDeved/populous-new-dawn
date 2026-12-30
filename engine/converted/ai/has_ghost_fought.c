#include "../original.h"

// 004f2a40
/* Whether a ghost has entered a fight (bit 0x200 of tribe 0's flags) */

uint has_ghost_fought(void)

{
  return game_state.tribes[0].flags & 0x200;
}
