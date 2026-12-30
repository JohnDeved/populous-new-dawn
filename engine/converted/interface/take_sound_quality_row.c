#include "menus.h"

// 004c4d90
/* Row of the options: change the quality of the sound */
void take_sound_quality_row(T_menu_item *row)
{
  if (row->value) level_flags |= 0x4000000;
  else level_flags &= ~0x4000000;
}
