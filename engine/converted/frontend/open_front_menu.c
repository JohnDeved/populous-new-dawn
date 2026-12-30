#include "../interface/menus.h"

// 00458790
/* The menus begin: at the start of the program with the startup page, later with the main menu */
void open_front_menu(void)
{
  menu_flags = MOUSE_MODE;
  if (menus_to_set_up) {
    menus_to_set_up = 0;
    clear_typed_text();
    set_up_menus();
    startup_pages[0].count = 0;
    while (*(int *)&startup_pages[0].paragraphs[startup_pages[0].count].flags != LAST_ROW) startup_pages[0].count++;
    find_levels();
    level_number = -1;
  }
  if (startup_page_seen) {
    leave_startup_page();
  } else {
    startup_page = 0;
    open_menu(STARTUP_MENU);
  }
  menu_idle_since = GetTickCount();
  backspace_held = 0;
}
