#include "../original.h"

// 00442ab0
/* Go to the screen that was asked for */

void set_interface_state_3_1(void)

{
  if (interface_state_2 != 0) {
    interface_state = interface_state_2;
  }
  interface_state_3 = 1;
  interface_state_4 = 0;
  return;
}
