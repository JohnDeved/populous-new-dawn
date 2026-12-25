#include "../original.h"

// 0044b100
/* Forget the tooltip at once */

void reset_tooltip(void)

{
  DAT_0068c6a5 = 0;
  tooltip_wait = 0;
  tooltip_text = 0;
  fixed_tooltip_flags = 0;
  DAT_0068c6bb = 0;
  DAT_0068c6a1 = 0;
  fixed_tooltip_time = 0;
  DAT_0068c6bf = 0;
  return;
}
