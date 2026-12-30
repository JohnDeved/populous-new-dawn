#include "../original.h"

// 004f5270
/* Whether the script set a cell for the Tower site search */

uint has_tower_cell(T_tribe *tribe)

{
  return tribe->computer_flags & 0x20;
}
