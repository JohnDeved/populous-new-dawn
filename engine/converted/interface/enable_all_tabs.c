#include "panels.h"

// 004a25e0
/* The player may open every tab again. Counts for the next init_hud */
void enable_all_tabs(void)
{
  for (int tab = 0; tab < 3; tab++) fixed_panel_buttons[3 + tab].flags &= ~8;
}
