#include "../original.h"

// 004f52b0
/* Whether the script set a marker for the intruder search */

uint has_defense_marker(T_tribe *tribe)

{
  return tribe->computer_flags & 0x10;
}
