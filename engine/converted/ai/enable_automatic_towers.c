#include "../original.h"

// 004f2e20
/* Enable automatic towers */

void enable_automatic_towers(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xfffffbff;
  return;
}
