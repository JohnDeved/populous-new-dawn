#include "menus.h"

// 004c4ea0
/* Row of the options: change the direction of turning */
void take_flip_rotation_row(T_menu_item *row)
{
  if (row->value != 0) level_flags |= 0x80000;
  else level_flags &= ~0x80000;
}
