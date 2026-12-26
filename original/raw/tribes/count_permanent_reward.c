#include "../original.h"

// 0041b580
/* Count a permanent reward once per spell or building: bit in the given statistic, total in
   statistic 9 */

void count_permanent_reward(char param_1,int param_2,byte param_3)

{
  uint *puVar1;
  uint uVar2;
  uint uVar3;

  if (param_1 != -1) {
    puVar1 = game_state.statistics[param_1] + param_2;
    uVar3 = 1 << (param_3 & 0x1f);
    uVar2 = *puVar1;
    if ((uVar3 & uVar2) == 0) {
      *puVar1 = uVar2 | uVar3;
      puVar1 = game_state.statistics[param_1] + 9;
      *puVar1 = *puVar1 + 1;
    }
  }
  return;
}
