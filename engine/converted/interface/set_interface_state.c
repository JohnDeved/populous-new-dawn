#include "../original.h"

// 00442b00
void set_interface_state(char param_1,char param_2,char param_3,short param_4)

{
  if (param_1 != '\0') {
    interface_state = param_1;
  }
  if (param_2 != '\0') {
    interface_state_2 = param_2;
  }
  if (param_3 != '\0') {
    interface_state_3 = param_3;
  }
  if (-1 < param_4) {
    interface_state_4 = (undefined1)param_4;
  }
  return;
}
