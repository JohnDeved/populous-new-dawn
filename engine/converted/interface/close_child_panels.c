#include "panels.h"

// 0044dc90
/* Let a panel close, and all panels it has opened */
void close_child_panels(T_panel *panel)
{
  int place;
  panel->phase = PANEL_CLOSES;
  while ((place = child_panel_place(panel))) close_child_panels(&panels[open_panels[place].panel]);
}
