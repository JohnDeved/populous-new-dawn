#include "../interface/menus.h"

// 004c3290
/* Places of the rows of the main menu */
void init_main_menu(void)
{
  show_rows(MAIN_MENU, -1);
  for (int row = 1; row <= 9; row++) item_of(MAIN_MENU, row)->y = 0x3aaa + row * 0x1000;
}
