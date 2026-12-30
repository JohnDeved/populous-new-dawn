#include "panels.h"

// 0044c620
/* Place of a panel in the list of open panels, 0 if it is not there */
int open_panel_place(int id)
{
  for (int place = 1; place < open_panel_end; place++)
    if (open_panels[place].id == id) return place;
  return 0;
}
