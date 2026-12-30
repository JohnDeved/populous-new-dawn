#include "../original.h"

// 0041c120
/* Count down how long group numbers are shown, once per frame */

void step_group_number_timers(void)

{
  int iVar1;

  iVar1 = 0;
  do {
    if (0 < group_number_timers[iVar1]) {
      group_number_timers[iVar1] = group_number_timers[iVar1] + -1;
    }
    iVar1 = iVar1 + 1;
  } while (iVar1 < 6);
  return;
}
