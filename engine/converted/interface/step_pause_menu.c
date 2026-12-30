#include "menus.h"

// 00458130
/* The menu over the game, once per frame */
void step_pause_menu(void)
{
  step_menu(menu);
  if (menu_flags & (LEFT_DOWN | RIGHT_DOWN) && menu_pointer_on_row && typed_text) drop_typed_text();
  menu_key_pressed = 0;
  blink_caret();
}
