#include "../original.h"

// 004f2a80
/* Let the computer Shaman cast Lightning at the enemy Shaman */

void enable_lightning_at_shaman(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x4000;
  return;
}
