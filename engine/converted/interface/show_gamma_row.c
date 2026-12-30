#include "menus.h"

// 004c4db0
/* Row of the options: how the brightness is set now */
void show_gamma_row(T_menu_item *row) { row->position = (gamma * 5 - 380) * 30; }
