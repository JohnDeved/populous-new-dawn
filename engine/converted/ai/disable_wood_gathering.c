#include "../original.h"

// 004f2280
/* Stop a computer tribe from starting to gather wood */

void disable_wood_gathering(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags & 0xfffdffff;
  return;
}
