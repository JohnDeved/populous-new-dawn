#include "panels.h"

// 0044cc40
/* Close a panel at once, and let the panels it has opened close */
void close_panel(int id)
{
  int place = open_panel_place(id);
  T_panel *panel = &panels[open_panels[place].panel];
  if (!place || panel->phase == PANEL_FREE) return;
  panel->phase = PANEL_FREE;
  EACH_BUTTON (button, panel) button->alive = 0;
  remove_open_panel(panel->id);
  while ((place = child_panel_place(panel))) close_child_panels(&panels[open_panels[place].panel]);
}
