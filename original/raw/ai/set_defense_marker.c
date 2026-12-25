#include "../original.h"

// 004f52d0
/* Script: marker for task 9. Has no effect */

void set_defense_marker(T_tribe *tribe,byte param_2)

{
  tribe->computer_flags = tribe->computer_flags | 0x10;
  tribe->defense_marker = param_2;
  return;
}
