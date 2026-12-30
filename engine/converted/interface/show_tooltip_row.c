#include "menus.h"

// 004c4e00
/* Row of the options: how the kind of tooltips is set now */
void show_tooltip_row(T_menu_item *row) { row->choice = (level_flags & 0x40000) != 0; }
