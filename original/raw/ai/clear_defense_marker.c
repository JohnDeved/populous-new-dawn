#include "../original.h"

// 004f52c0
/* Forget the marker for the intruder search */

void clear_defense_marker(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xffffffef;
  return;
}
