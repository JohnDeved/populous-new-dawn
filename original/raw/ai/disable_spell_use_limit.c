#include "../original.h"

// 004f20f0
/* Disable spell use limit */

void disable_spell_use_limit(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xfffbffff;
  return;
}
