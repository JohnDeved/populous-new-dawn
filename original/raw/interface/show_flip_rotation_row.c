#include "menus.h"

// 004c4e80
/* Row of the options: how the direction of turning is set now */
void show_flip_rotation_row(T_menu_item *row) { row->value = (level_flags & 0x80000) != 0; }
