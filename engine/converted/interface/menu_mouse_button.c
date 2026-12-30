#include "menus.h"

enum { DOUBLE_CLICK = 500 };  // milliseconds; the original asks Windows

// 00459000
/* A mouse button in menus */
int menu_mouse_button(int button, int down)
{
  menu_idle_since = GetTickCount();
  int bit = button == 0xf0 ? LEFT_DOWN : button == 0xf1 ? RIGHT_DOWN : button == 0xf2 ? 8 : 0;
  menu_flags = down ? menu_flags | bit : menu_flags & ~bit;
  if (bit == LEFT_DOWN && down) {
    uint32_t now = GetTickCount();
    menu_flags = now - menu_click_time < DOUBLE_CLICK ? menu_flags | DOUBLE : menu_flags & ~DOUBLE;
    menu_click_time = now;
  }
  if (menu == STARTUP_MENU && down) run_timed_menu_action();
  return 1;
}
