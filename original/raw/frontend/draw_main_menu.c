#include "../interface/menus.h"

enum { GLOW_TIME = 100, CARET_TIME = 250 };  // milliseconds

// 00459100
/* Pictures of the glow at the pointer, and the blinking end of a text that is typed */
void draw_main_menu(void)
{
  uint32_t now = GetTickCount();
  if (menu_flags & MOUSE_MODE && menu_glow_time + GLOW_TIME < now) {
    menu_glow_time = now;
    fecursor_sprite_counter = (fecursor_sprite_counter + 1) % 8;
  }
  if (typed_text && list_caret_time + CARET_TIME < now) {
    list_caret_time = now;
    list_caret_on = !list_caret_on;
  }
}
