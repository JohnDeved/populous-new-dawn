#include "../original.h"

// 004f2260
/* Whether the script lets a computer tribe gather wood */

uint gathers_timber(T_tribe *tribe)

{
  return tribe->computer_flags & 0x20000;
}
