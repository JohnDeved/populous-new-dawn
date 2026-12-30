#include "menus.h"

// 004c4e20
/* Row of the options: change the kind of tooltips */
void take_tooltip_row(T_menu_item *row)
{
  if (row->choice != 0) level_flags |= 0x40000;
  else level_flags &= ~0x40000;
}
