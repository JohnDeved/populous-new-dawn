#include "menus.h"

// 004c4ee0
/* Row of the options: change whether people stay selected */
void take_stay_selected_row(T_menu_item *row)
{
  if (row->value == 0) level_flags |= 0x100000;
  else level_flags &= ~0x100000;
}
