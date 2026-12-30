#include "menus.h"

// 004c4c50
/* Row of the options: how the sound is set now */
void show_sound_row(T_menu_item *row) { row->value = sound_on != 0; }
