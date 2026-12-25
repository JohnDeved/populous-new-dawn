#include "../interface/panels.h"

// 00492d20
/* Command 1143: open one tab (0 Buildings, 1 Spells, 2 Followers) and disable the other two */
void script_open_tab(int tab)
{
  if (tab < 0 || tab > 2) return;
  int id = tab == 0 ? 39 : tab == 1 ? 38 : 40;
  EACH_BUTTON (button, &panels[1])
    if (button->id >= 38 && button->id <= 40) button->enabled = button->id == id;
  if (tab == 0) show_buildings_tab();
  else if (tab == 1) show_spells_tab();
  else show_followers_tab();
}
