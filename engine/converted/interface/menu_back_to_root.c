#include "menus.h"

// 004c3800
/* From a page to the menu that opened it */
void menu_back_to_root(void)
{
  if (typed_text) {
    drop_typed_text();
    return;
  }
  open_menu(level_flags_1 & MENU_OPEN ? PAUSE_MENU : star_map_flags & 0x100 ? STAR_MAP_MENU : 0);
}
