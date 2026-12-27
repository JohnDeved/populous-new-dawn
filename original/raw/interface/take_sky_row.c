#include "menus.h"

// 004c5110
/* Row of the options: change the sky */
void take_sky_row(T_menu_item *row)
{
  if (row->value != 0) level_flags_2 |= 0x8000;
  else level_flags_2 &= ~0x8000;
}
