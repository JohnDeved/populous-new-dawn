#include "../original.h"

// 004f2270
/* Let a computer tribe gather wood */

void enable_timber_gathering(T_tribe *tribe)

{
  tribe->computer_flags = tribe->computer_flags | 0x20000;
  return;
}
