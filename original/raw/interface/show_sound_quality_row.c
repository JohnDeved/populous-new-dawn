#include "menus.h"

// 004c4d70
/* Row of the options: how the quality of the sound is set now */
void show_sound_quality_row(T_menu_item *row) { row->value = (level_flags & 0x4000000) != 0; }
