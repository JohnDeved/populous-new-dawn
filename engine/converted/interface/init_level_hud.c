#include "panels.h"

// 0042cd30
/* A new control panel at the start of a level, with or without tooltips as the option says */
void init_level_hud(void)
{
  window_button = -1;
  init_hud();
  switch_tooltips_off();
  if (level_flags & 0x800) switch_tooltips_on();
}
