#include "../original.h"

// 0044b100
/* Forget the tooltip at once */

void reset_tooltip(void)

{
  tooltip_subject = 0;
  tooltip_wait = 0;
  tooltip_text[0] = 0;
  fixed_tooltip_flags = 0;
  fixed_tooltip_place = 0;
  tooltip_owner = 0;
  fixed_tooltip_time = 0;
  tooltip_warns = 0;
  return;
}
