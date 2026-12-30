#include "../original.h"

// 004f5280
/* Script: where ordinary Towers are searched */

void set_tower_cell(T_tribe *tribe,byte param_2,byte param_3)

{
  undefined2 local_2;

  local_2 = CONCAT11(param_3,param_2);
  tribe->computer_flags = tribe->computer_flags | 0x20;
  tribe->tower_cell = local_2;
  return;
}
