#include "panels.h"

// 0044c580
/* Take a panel out of the list of open panels */
void remove_open_panel(int id)
{
  int place = open_panel_place(id);
  if (!place) return;
  open_panel_end--;
  for (; place < open_panel_end; place++) open_panels[place] = open_panels[place + 1];
  open_panels[open_panel_end] = (T_open_panel){0};
}
