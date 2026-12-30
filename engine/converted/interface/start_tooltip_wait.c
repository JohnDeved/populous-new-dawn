#include "../original.h"

// 004a2530
void start_tooltip_wait(void)

{
  if (tooltip_delay == 0) {
    tooltip_delay = frames_last_second;
    if ((int)frames_last_second < 0xc) {
      tooltip_delay = 0xc;
    }
  }
  tooltip_wait = tooltip_delay + 1;
  return;
}
