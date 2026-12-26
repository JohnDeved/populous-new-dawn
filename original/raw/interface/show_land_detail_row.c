#include "menus.h"

// 004c5260
/* Row of the options: how the detail of the land is set now */
void show_land_detail_row(T_menu_item *row) { row->value = (level_flags_2 & 0x80000000) != 0; }
