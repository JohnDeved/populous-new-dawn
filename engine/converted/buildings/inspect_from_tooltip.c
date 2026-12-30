#include "../original.h"

// 00508fe0
/* Open the info panel when a name is first shown */

void inspect_from_tooltip(void)

{
  held_input_flags = held_input_flags | 0x40;
  inspect_under_pointer(1,0);
  return;
}
