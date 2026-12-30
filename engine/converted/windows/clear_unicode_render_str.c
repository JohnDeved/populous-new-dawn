#include "../original.h"

// 0047aa80
/* Take the status line away */
void clear_unicode_render_str(void)
{
  status_flags &= ~1;
  status_line.text[0] = 0;
  status_line.kind = 0;
  status_text_time = 0;
}
