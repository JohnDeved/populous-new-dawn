#include "menus.h"

// 004c4cd0
/* Row of the options: how the music is set now */
void show_music_row(T_menu_item *row) { row->value = music_mode != 0; }
