#include "../original.h"

// 004f2aa0
/* Let the computer Shaman cast Lightning at manned enemy Towers */

void enable_lightning_at_towers(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x8000;
  return;
}
