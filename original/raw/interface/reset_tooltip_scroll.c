#include "tooltips.h"

// 0044b070
/* While no tooltip is shown, return its scrolling to the start with a two second wait */
void reset_tooltip_scroll(void)
{
  if (tooltip_shown) return;
  tooltip_scroll = 0;
  tooltip_scroll_wait = frames_last_second * 2;
}
