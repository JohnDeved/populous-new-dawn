#include "../original.h"

// 004f2ab0
/* Stop the computer Shaman from casting Lightning at manned enemy Towers */

void disable_lightning_at_towers(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xffff7fff;
  return;
}
