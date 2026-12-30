#include "menus.h"

enum { DEMO_AFTER = 180000 };  // milliseconds without a key or a move of the mouse

// 0045adb0
/* A frame of the open menu before a game or over the star map */
void step_front_menu(void)
{
  step_menu(menu);
  if (menu_flags & (LEFT_DOWN | RIGHT_DOWN) && menu_pointer_on_row && typed_text) drop_typed_text();
  if (!(level_flags_1 & MENU_OPEN) && (menu == MAIN_MENU || menu == QUIT_MENU) &&
      menu_idle_since + DEMO_AFTER < GetTickCount())
    start_demo(0);
  menu_key_pressed = 0;
}
