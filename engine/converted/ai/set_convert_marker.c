#include "../original.h"

// 004f44b0
/* Set the first place where the Shaman converts wild people to a marker */

void set_convert_marker(T_tribe *tribe,int param_2)

{
  ushort uVar1;

  uVar1 = level_header.markers[param_2];
  tribe->computer_flags = tribe->computer_flags | 0x40;
  tribe->convert_cell = uVar1;
  return;
}
