#include "../interface/menus.h"

// 004c5c00
/* Leave the page after its time */
void step_startup_page(T_menu_item *item)
{
  int time = startup_pages[startup_page].time;
  if (time >= 0 && (uint32_t)(item->pointed + time) < GetTickCount()) run_timed_menu_action();
}
