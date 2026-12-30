#include "../interface/menus.h"

// 004c4610
/* Menu 15: a click on a level */
void pick_single_level(T_menu_list *list) { level_number = list->entries[list->chosen].value; }
