#include "../original.h"

// 004f20d0
/* Whether computer spells have a use limit */

uint has_spell_use_limit(T_tribe *tribe)

{
  return tribe->computer_flags & 0x40000;
}
