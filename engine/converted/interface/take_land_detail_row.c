#include "menus.h"

// 004c5280
/* Row of the options: change the detail of the land */
void take_land_detail_row(T_menu_item *row)
{
  if (row->value != 0) level_flags_2 |= 0x80000000;
  else level_flags_2 &= ~0x80000000;
}
