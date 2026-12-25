#include "menus.h"

// 004c4cb0
/* Row of the options: change the volume of the sound */
void take_sound_volume_row(T_menu_item *row)
{
  int volume = row->position >> 9;
  sound_volume = volume < 0 ? 0 : volume > 127 ? 127 : volume;
}
