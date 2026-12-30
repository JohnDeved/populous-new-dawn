#include "panels.h"

SMALL int new_panel(int id)
{
  int kind = 1, index = 1;
  while (panel_table[kind].id && panel_table[kind].id != id) kind++;
  while (index <= 10 && panels[index].phase != PANEL_FREE) index++;
  if (!panel_table[kind].id || index > 10) return 0;
  const T_panel *start = &panel_table[kind];
  T_panel *panel = &panels[index];
  panel->phase = PANEL_OPENS;
  panel->id = start->id;
  panel->frames = start->frames;
  panel->buttons = start->buttons;
  panel->network_buttons = start->network_buttons;
  panel->x = (start->x << 16) / 640;
  panel->y = (start->y << 16) / 480;
  panel->width = (start->width << 16) / 640;
  panel->height = (start->height << 16) / 480;
  panel->draw = start->draw;
  panel->opened = start->opened;
  panel->refresh = start->refresh;
  panel->unused_function = start->unused_function;
  panel->opened_by = 0;
  panel->index = index;
  panel->kind = kind;
  panel->visible = panels_visible;
  panel->first_button = 0;
  int never = session_flags & NETWORK_GAME ? 1 | 8 : 2 | 8;
  T_button_def *def = session_flags & NETWORK_GAME ? panel->network_buttons : panel->buttons;
  for (; def->kind != BUTTON_END; def++)
    if (!(def->flags & never) && !create_button(panel, def)) break;
  raise_panel(panel);
  if (panel->opened) ((code *)panel->opened)(panel);
  return index;
}

// 0044c650
/* Create a panel and its buttons from the table, or bring it to the top. Returns its index */
int open_panel(int id)
{
  int index = panels[open_panels[open_panel_place(id)].panel].index;
  if (!index) {
    index = new_panel(id);
    if (interface_state == 2 && !button_pressed_by_id) play_sound(0, 0x6d, 1);
  } else {
    T_panel *panel = &panels[index];
    if (panel->phase == PANEL_CLOSES) {
      panel->phase = PANEL_OPENS;
      panel->frames = panel_table[panel->kind].frames;
    }
    panel->visible = panels_visible;
    raise_panel(panel);
  }
  T_panel *panel = &panels[index];
  int opened;
  EACH_BUTTON (tab, panel)
    if (tab->kind == BUTTON_TAB && tab->toggled && tab->opens_panel && (opened = open_panel(tab->opens_panel))) {
      panels[opened].opened_by = tab->panel;
      break;
    }
  EACH_BUTTON (toggle, panel)
    if (toggle->kind == BUTTON_TOGGLE && toggle->toggled && toggle->opens_panel &&
        (opened = open_panel(toggle->opens_panel)))
      panels[opened].opened_by = toggle->panel;
  EACH_BUTTON (button, panel) refresh_button(button);
  return index;
}
