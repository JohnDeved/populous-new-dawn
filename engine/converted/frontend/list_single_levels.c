#include "../interface/menus.h"

// 004c45e0
/* Menu 15 opens */
void list_single_levels(T_menu_list *list)
{
  if (single_levels_to_list) {
    single_levels_to_list = 0;
    fill_level_list(list, -999);
  }
  level_number = 1;
}
