#include "../original.h"

// 0041b5c0
/* Turn the clock at state+0xccc4a from start time to elapsed milliseconds, or back */

void swap_clock_form(void)

{
  DWORD DVar1;

  DVar1 = timeGetTime();
  game_state.level_clock = DVar1 - game_state.level_clock;
  return;
}
