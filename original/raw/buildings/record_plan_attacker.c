#include "../original.h"

// 004ba5b0
/* Remember which tribe hit the plan */

void record_plan_attacker(int param_1,char param_2)

{
  if (param_2 != -1) {
    *(char *)(param_1 + 0xa0) = param_2;
  }
  return;
}
