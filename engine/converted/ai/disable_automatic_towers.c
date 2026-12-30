#include "../original.h"

// 004f2e30
/* Disable automatic towers */

void disable_automatic_towers(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x400;
  return;
}
