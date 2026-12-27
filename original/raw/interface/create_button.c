#include "panels.h"

// 0044ca80
/* Create one button of a panel. Returns its index, or 0 if there is no room */
int create_button(T_panel *panel, T_button_def *def)
{
  int index = 1;
  while (index <= 256 && buttons[index].alive) index++;
  if (index > 256) return 0;
  T_button *button = &buttons[index];
  button->index = index;
  button->id = def->id;
  button->kind = def->kind;
  button->closes_panel = def->closes_panel;
  button->toggled = def->start_state;
  button->on_left = def->on_left;
  button->on_right = def->on_right;
  button->on_pointer = def->on_pointer;
  button->draw_place[0] = panel->x + (def->draw_place[0] << 16) / 640;
  button->draw_place[1] = panel->y + (def->draw_place[1] << 16) / 480;
  button->click_place[0] = panel->x + (def->click_place[0] << 16) / 640;
  button->click_place[1] = panel->y + (def->click_place[1] << 16) / 480;
  button->size[0] = (def->size[0] << 16) / 640;
  button->size[1] = (def->size[1] << 16) / 480;
  button->picture = def->picture;
  button->draw = def->draw;
  button->opens_panel = def->opens_panel;
  button->tooltip_when_enabled = def->tooltip_when_enabled;
  button->key = def->key;
  button->refresh = def->refresh;
  button->panel = panel->index;
  button->click_sound = !(def->flags & 4);
  button->help_topic = def->help_topic;
  button->tooltip = def->tooltip;
  button->tooltip_format = def->flags & 0x10 ? 1 : def->flags & 0x20 ? 2 : def->flags & 0x40 ? 3 : 0;
  button->left_held = button->kind == BUTTON_TAB && button->toggled;
  button->right_held = 0;
  button->alive = button->enabled = button->visible = 1;
  button->pointer_over = 0;
  button->next = panel->first_button;
  panel->first_button = index;
  return index;
}
