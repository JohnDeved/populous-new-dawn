#include "panels.h"

// 0044dc30
/* Place of a panel that this one has opened, or 0 */
int child_panel_place(T_panel *panel)
{
  for (int place = 1; place < open_panel_end; place++) {
    T_panel *child = &panels[open_panels[place].panel];
    if ((child->phase == PANEL_OPEN || child->phase == PANEL_OPENS) && child->opened_by == panel->index)
      return place;
  }
  return 0;
}
