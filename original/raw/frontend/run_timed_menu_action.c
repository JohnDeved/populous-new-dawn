#include "../interface/menus.h"

// 0045d7f0
/* What comes after a startup page */
void run_timed_menu_action(void)
{
  if (startup_pages[startup_page].end) ((code *)startup_pages[startup_page].end)();
}
