#include "menus.h"

// 004c4f00
/* Row of the options: how whether the Shaman casts by herself is set now */
void show_autocast_row(T_menu_item *row) { row->value = (level_flags & 0x20000) != 0; }
