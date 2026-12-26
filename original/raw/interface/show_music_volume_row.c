#include "menus.h"

// 004c4d20
/* Row of the options: how the volume of the music is set now */
void show_music_volume_row(T_menu_item *row) { row->position = music_volume << 9; }
