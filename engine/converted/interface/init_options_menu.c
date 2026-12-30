#include "menus.h"

// 004c47f0
/* Start on the Game page */
void init_options_menu(void)
{
  show_rows(OPTIONS_MENU, 1ull | 1ull << 33);
  item_of(OPTIONS_MENU, 0)->pointed = 0;
}
