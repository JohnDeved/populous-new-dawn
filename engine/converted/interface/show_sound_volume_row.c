#include "menus.h"

// 004c4c90
/* Row of the options: how the volume of the sound is set now */
void show_sound_volume_row(T_menu_item *row) { row->position = sound_volume << 9; }
