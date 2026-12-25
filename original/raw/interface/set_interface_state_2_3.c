#include "../original.h"

// 00442a60
void set_interface_state_2_3(char param_1)

{
  DAT_0059dee0 = 1;
  if ((param_1 == '\a') && (level_number_1b = (undefined1)level_number, interface_state == '\x02'))
  {
    screen_resolution_index = screen_resolution_index_current;
  }
  if (param_1 != '\0') {
    interface_state_2 = param_1;
  }
  interface_state_3 = 5;
  interface_state_4 = 0;
  return;
}
