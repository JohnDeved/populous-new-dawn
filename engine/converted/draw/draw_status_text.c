#include "../original.h"

// 00523200
/* The status line has its time. The original also draws it, or "Paused", or the note that the input
   is locked, which happens outside */
void draw_status_text(void)
{
  if (demo_flags & 4 || !(status_flags & 1)) return;
  if (--status_text_time < 1) clear_unicode_render_str();
}
