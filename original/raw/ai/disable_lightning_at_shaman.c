#include "../original.h"

// 004f2a90
/* Stop the computer Shaman from casting Lightning at the enemy Shaman */

void disable_lightning_at_shaman(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xffffbfff;
  return;
}
