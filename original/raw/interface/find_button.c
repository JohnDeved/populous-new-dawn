#include "panels.h"

// 0044dd20
/* Button on an open panel by its id, or 0 */
T_button *find_button(int id)
{
  for (int place = 1; place < open_panel_end; place++) {
    T_panel *panel = &panels[open_panels[place].panel];
    if (panel->phase == PANEL_OPEN && panel->visible)
      EACH_BUTTON (button, panel)
        if (button->draw && button->alive && button->id == id) return button;
  }
  return 0;
}
