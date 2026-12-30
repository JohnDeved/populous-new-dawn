#include "panels.h"

// 0044bb80
/* Pixels the control panel takes from the view */
int update_hud_width(void)
{
  int panel = open_panels[open_panel_place(fixed_panel)].panel;
  hud_width = 0x80;
  if (session_flags & HUD_HIDDEN) hud_width = 0;
  else if (panel) hud_width = pixels_across(panels[panel].width);
  return hud_width;
}
