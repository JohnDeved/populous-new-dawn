#include "star_map.h"

enum { BEGIN_WORLD = 0x3d2, NOT_WON_YET, WON_BEFORE };  // texts
enum { START_X = 577, START_Y = 430, START_PICTURE = 11 };

SMALL int is_pointed(int left, int top, int picture)
{
  uint8_t *entry = (uint8_t *)pls_panel_sprites.mem_start + 8 * picture;
  int x = star_map_pointer[0], y = star_map_pointer[1];
  return left < x && x <= left + PART(*entry, 4, 2) && top < y && y <= top + PART(*entry, 6, 2);
}

// 0047e660
/* Which button of the panel is under the pointer, and its tooltip */
void draw_star_map_panel(void)
{
  if (interface_state_3 == LEFT) return;  // after the last picture
  int text = -1;
  for (int i = 0; i < star_map_button_count; i++) {
    T_star_map_button *button = &star_map_buttons[i];
    if (!is_level_open(i + 1)) continue;
    int won = is_level_won(i + 1);
    int picture = (button->kind == 1 ? 3 : button->kind == 2 ? 1 : 5) + (won != 0);
    // A pressed one has moved, and may have left the pointer
    button->pointed = is_pointed(button->x + button->pressed, button->y + button->pressed, picture);
    if (button->pointed) text = won ? WON_BEFORE : NOT_WON_YET;
  }
  start_button_pointed = is_pointed(START_X, START_Y, START_PICTURE);
  if (start_button_pointed) text = BEGIN_WORLD;
  if (!(star_map_flags & CLOSING_IN)) draw_star_map_tooltip(text);
}
