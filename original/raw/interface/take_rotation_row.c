#include "menus.h"

// 004c4e60
/* Row of the options: change what turns the camera */
void take_rotation_row(T_menu_item *row)
{
  if (row->choice != 0) level_flags |= 0x200000;
  else level_flags &= ~0x200000;
}
