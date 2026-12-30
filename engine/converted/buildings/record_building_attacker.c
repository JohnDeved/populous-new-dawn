#include "../original.h"

// 00408d00
/* Remember which tribe hit the building */

void record_building_attacker(int param_1,char param_2)

{
  if (param_2 != -1) {
    *(char *)(param_1 + 0xaf) = param_2;
  }
  return;
}
