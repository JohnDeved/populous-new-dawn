#include "../original.h"

// 004f0de0
/* Forget the alarm about an enemy in a tower's sight */

void clear_tower_alarm(void)

{
  DAT_0089c6a1 = 0xffffffff;
  DAT_008922dc = 0;
  DAT_008922e0 = 0;
  DAT_0089c6a5 = 0;
  return;
}
