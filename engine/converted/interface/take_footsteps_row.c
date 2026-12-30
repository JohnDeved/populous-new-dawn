#include "menus.h"

// 004c5150
/* Row of the options: change the footsteps */
void take_footsteps_row(T_menu_item *row)
{
  if (row->value == 0) level_flags_2 |= 0x10000;
  else level_flags_2 &= ~0x10000;
}
