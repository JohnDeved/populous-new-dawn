#include "../interface/menus.h"

// 004c5b60
/* Set up the page before the main menu and its clock */
void open_startup_page(T_menu_item *item)
{
  T_startup_page *page = &startup_pages[startup_page];
  load_fe(page->pictures);
  if (page->time >= 0) item->pointed = GetTickCount();
  show_rows(STARTUP_MENU, 1);
  for (int i = 0; i < page->count; i++) {
    T_menu_heading *paragraph = (T_menu_heading *)item_of(STARTUP_MENU, i + 1);
    *paragraph = page->paragraphs[i];
    paragraph->flags &= ~(ABSENT | NOT_CHOSEN);
  }
}
