#include "menus.h"

// 004c5130
/* Row of the options: how the footsteps is set now */
void show_footsteps_row(T_menu_item *row) { row->value = (level_flags_2 & 0x10000) == 0; }
