#include "../original.h"

// 0045e730
/* Place of the open encyclopaedia, because a click beside it asks for help again, its scroll handle
   and a new page. The original also draws it, which happens outside */
void draw_encyclopaedia(void)
{
  int panel = panel_width(), width = (int16_t)screen_width - panel;
  int margin = width / (width < 401 ? 28 : 14);
  T_window *window = &windows[2];
  if (window->x != panel + margin) help_page_changed = 1;
  window->x = panel + margin;
  window->y = margin;
  window->width = width - 2 * margin;
  window->height = (int16_t)screen_height - 2 * margin;
  draw_help_scrollbar();
  update_help_text();
}
