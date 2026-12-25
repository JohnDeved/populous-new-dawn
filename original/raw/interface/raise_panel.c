#include "panels.h"

// 0044ce80
/* Put a panel on top of all others */
void raise_panel(T_panel *panel)
{
  if (open_panel_end >= 10) return;
  int place = open_panel_place(panel->id);
  if (place)
    for (; place < open_panel_end; place++) open_panels[place] = open_panels[place + 1];
  else
    open_panel_end++;
  open_panels[open_panel_end - 1] = (T_open_panel){panel->id, panel->index};
}
