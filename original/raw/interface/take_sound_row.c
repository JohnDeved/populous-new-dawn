#include "menus.h"

// 004c4c70
/* Row of the options: change the sound */
void take_sound_row(T_menu_item *row)
{
  sound_on = row->value != 0;
  if (!sound_on) stop_sounds_at_once();
}
