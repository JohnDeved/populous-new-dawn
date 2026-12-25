#include "panels.h"

// 004a2620
/* The Spells tab shows the land shaping spells or the normal ones */
void choose_spells_panel(char shaping)
{
  int panel = shaping == 1 ? 7 : 2;
  sort_spells_again();
  fixed_panel_buttons[3].opens_panel = panel;
  T_button *tab = find_button(38);
  if (tab) tab->opens_panel = panel;
}
