#include "pointed.h"

// 004ff0f0
/* Condition: an own swamp in the cell */
int own_swamp_under_pointer(void)
{
  return on_target() && owned_swamp_at(*(uint16_t *)&target_cell_x, player_tribe) != 0;
}
