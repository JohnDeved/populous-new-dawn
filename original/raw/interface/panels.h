// The control panel. `panels` and `buttons` hold what is alive now, `panel_table` how it starts.
#pragma once
#include "../original.h"

enum { PANEL_FREE, PANEL_OPENS, PANEL_OPEN, PANEL_CLOSES };
enum { BUTTON_CLICK = 1, BUTTON_REPEAT, BUTTON_TOGGLE, BUTTON_TAB = 5, BUTTON_HOLD = 8, BUTTON_END };
enum { HUD_HIDDEN = 4, NETWORK_GAME = 8 };  // bits of session_flags

#define EACH_BUTTON(b, panel) \
  for (T_button *b = &buttons[(panel)->first_button]; b != buttons; b = &buttons[b->next])

#define SMALL static inline __attribute__((always_inline))

SMALL int key_is_down(int key) { return keys_down[key] && !keys_up[key]; }
SMALL int shift_is_down(void) { return key_is_down(0x2a) || key_is_down(0x36); }
SMALL int ctrl_is_down(void) { return key_is_down(0x1d) || key_is_down(0x9d); }
SMALL int alt_is_down(void) { return key_is_down(0x38) || key_is_down(0xb8); }

SMALL int pointer_inside(const int32_t *place, const int32_t *size)
{
  return place[0] <= hud_pointer_part_x && hud_pointer_part_x < place[0] + size[0] &&
         place[1] <= hud_pointer_part_y && hud_pointer_part_y < place[1] + size[1];
}

SMALL int pointer_on_button(const T_button *button)
{
  return !(session_flags & HUD_HIDDEN) && pointer_inside(button->click_place, button->size);
}

SMALL void refresh_button(T_button *button)
{
  button->pointer_over = 0;
  if (!panels[button->panel].visible) return;
  if (button->refresh) ((code *)button->refresh)(button);
  if (!pointer_on_button(button)) button->left_held = button->right_held = 0;
}

// 16.16 parts of the screen as pixels: the width is cut off, the height rounded
SMALL int pixels_across(int part) { return part * (int16_t)screen_width / 65536; }
SMALL int pixels_down(int part)
{
  return (part * (int16_t)screen_height + (int16_t)screen_height / 2) / 65536;
}

// Left, top, right and bottom of a button on the screen
SMALL void button_place(int *place, const T_button *button)
{
  place[0] = pixels_across(button->draw_place[0]);
  place[1] = pixels_down(button->draw_place[1]);
  place[2] = pixels_across(button->draw_place[0] + button->size[0]);
  place[3] = pixels_down(button->draw_place[1] + button->size[1]);
}
