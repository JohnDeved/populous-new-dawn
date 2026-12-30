#include "menus.h"

// 004c4ec0
/* Row of the options: how whether people stay selected is set now */
void show_stay_selected_row(T_menu_item *row) { row->value = (level_flags & 0x100000) == 0; }
