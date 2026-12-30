#include "panels.h"

// 0044a280
/* Clear all panels and create the fixed one */
void init_hud(void)
{
  // From panels_visible to the end of the buttons
  for (uint8_t *at = (uint8_t *)&panels_visible; at < (uint8_t *)&panels_visible + 0x84ba; at++) *at = 0;
  highlighted_button = -1;
  tooltip_scroll = 0;
  panels_visible = 1;
  open_panel_end = 1;
  tooltips_on = 1;
  fixed_panel = 1;
  tooltip_scroll_wait = frames_last_second * 2;
  choose_spells_panel(0);
  enable_all_tabs();
  open_panel(fixed_panel);
}
