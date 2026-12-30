#include "../interface/menus.h"

enum { BACKSPACE = 0xe };
// Shift, Ctrl and Alt, left and right
static const uint8_t keys[][2] = {{0x2a, 1}, {0x36, 2}, {0x1d, 4}, {0x9d, 8}, {0x38, 0x10}, {0xb8, 0x20}};

// 00458dd0
/* A key in menus: Backspace while a text is typed, Shift, Ctrl and Alt, then all others */
int menu_key_event(int key, int down)
{
  menu_idle_since = GetTickCount();
  if (key == BACKSPACE) {
    backspace_held = down != 0;
    if (down) backspace_pressed = 1;
  }
  for (int i = 0; i < 6; i++)
    if (key == keys[i][0]) DAT_0059d15c = down ? DAT_0059d15c | keys[i][1] : DAT_0059d15c & ~keys[i][1];
  menu_modifiers = (DAT_0059d15c & 3 ? 1 : 0) | (DAT_0059d15c & 0xc ? 2 : 0) | (DAT_0059d15c & 0x30 ? 4 : 0);
  menu_key(key, down);
  return 1;
}
