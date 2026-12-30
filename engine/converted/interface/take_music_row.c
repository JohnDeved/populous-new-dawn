#include "menus.h"

// 004c4cf0
/* Row of the options: change the music */
void take_music_row(T_menu_item *row)
{
  music_mode = row->value != 0;
  if (music_mode) start_level_music();
  else stop_music();
}
