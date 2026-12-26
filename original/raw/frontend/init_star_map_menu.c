#include "../interface/menus.h"

// 0042cf30
/* The menu over the star map opens with all its rows */
void init_star_map_menu(void)
{
  show_rows(STAR_MAP_MENU, -1);
  for (int row = 1; row < menus[STAR_MAP_MENU].row_count; row++) item_of(STAR_MAP_MENU, row)->y = 0x4555 + 0x1000 * row;
}
