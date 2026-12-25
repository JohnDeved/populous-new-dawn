#include "../original.h"

// 0041b550
/* Add to one of a tribe's 12 statistics; tribe -1 is ignored */

void add_tribe_statistic(char param_1,int param_2,int param_3)

{
  uint *puVar1;

  if (param_1 != -1) {
    puVar1 = game_state.statistics[param_1] + param_2;
    *puVar1 = *puVar1 + param_3;
  }
  return;
}
