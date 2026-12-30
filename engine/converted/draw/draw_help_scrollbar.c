#include "../original.h"

// 0045e400
/* Follow the mouse while it drags the scroll handle of a help page. The original also draws the
   handle here, which happens outside */
void draw_help_scrollbar(void)
{
  if (!help_scroll_end) return;
  if (!keys_down[0xf0] || keys_up[0xf0]) help_drag_y = 0;
  if (!help_drag_y) return;
  help_scroll += (int)screen_coord_3_y - help_drag_y;
  help_drag_y = screen_coord_3_y;
  if (help_scroll < 0) help_scroll = 0;
  if (help_scroll > help_scroll_end) help_scroll = help_scroll_end;
}
