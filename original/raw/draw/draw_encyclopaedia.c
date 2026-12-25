#include "../original.h"

// 0045e730
/* Place of the open encyclopaedia, because a click beside it asks for help again, and its scroll
   handle. The original then draws it, which happens outside */
void draw_encyclopaedia(void)
{
  int panel = panel_width(), width = (int16_t)screen_width - panel;
  int margin = width / (width < 401 ? 28 : 14);
  DAT_005a21c6 = panel + margin;
  DAT_005a21c8 = margin;
  DAT_005a21ca = width - 2 * margin;
  DAT_005a21cc = (int16_t)screen_height - 2 * margin;
  draw_help_scrollbar();
}
