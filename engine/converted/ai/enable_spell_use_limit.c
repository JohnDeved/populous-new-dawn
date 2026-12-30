#include "../original.h"

// 004f20e0
/* Enable spell use limit */

void enable_spell_use_limit(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x40000;
  return;
}
