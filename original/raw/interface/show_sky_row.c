#include "menus.h"

// 004c50f0
/* Row of the options: how the sky is set now */
void show_sky_row(T_menu_item *row) { row->value = (level_flags_2 & 0x8000) != 0; }
