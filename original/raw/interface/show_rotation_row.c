#include "menus.h"

// 004c4e40
/* Row of the options: how what turns the camera is set now */
void show_rotation_row(T_menu_item *row) { row->choice = (level_flags & 0x200000) != 0; }
