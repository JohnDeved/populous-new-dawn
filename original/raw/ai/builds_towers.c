#include "../original.h"

// 004f2e00
/* Whether a computer tribe may build Towers on its own */

bool builds_towers(T_tribe *tribe)

{
  return (tribe->computer_flags & 0x400) == 0;
}
