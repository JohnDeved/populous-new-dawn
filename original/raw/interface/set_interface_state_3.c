#include "../original.h"

// 00442ae0
void set_interface_state_3(char param_1)

{
  if (param_1 == '\x03') {
    DAT_0059dee0 = 0;
  }
  interface_state_3 = param_1;
  return;
}
