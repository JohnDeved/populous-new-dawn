#include "menus.h"

// 00458130
/* The menu over the game, once per frame */
void step_pause_menu(void)
{
  step_menu(menu);
  menu_key_pressed = 0;
  blink_caret();
}
