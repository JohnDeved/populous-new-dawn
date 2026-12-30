#include "menus.h"

// 004c4f20
/* Row of the options: change whether the Shaman casts by herself */
void take_autocast_row(T_menu_item *row)
{
  if (row->value != 0) level_flags |= 0x20000;
  else level_flags &= ~0x20000;
}
