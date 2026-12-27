#include "../original.h"

// 004f6020
/* Base cell, or the Shaman's cell in the level file before a base exists */

ushort computer_base_cell(T_tribe *tribe)

{
  if (tribe->base_set == 0) {
    return tribe->shaman_start_cell;
  }
  return tribe->base_cell;
}
