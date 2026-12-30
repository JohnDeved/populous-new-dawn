#include "menus.h"

// 004c4d40
/* Row of the options: change the volume of the music */
void take_music_volume_row(T_menu_item *row)
{
  int volume = row->position >> 9;
  music_volume = volume < 0 ? 0 : volume > 127 ? 127 : volume;
}
