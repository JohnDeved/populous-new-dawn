#include "../interface/menus.h"

// 004c5cd0
/* Go to the main menu */
void leave_startup_page(void)
{
  startup_page_seen = 1;
  load_fe(0);
  open_menu(MAIN_MENU);
}
