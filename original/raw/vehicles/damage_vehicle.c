#include "../original.h"

// 00466f00
/* Take life from a vehicle of another tribe */

void damage_vehicle(int param_1,char param_2,short param_3)

{
  if (((PART(level_flags_2,3,1) & 4) == 0) && (*(char *)(param_1 + 0x2f) != param_2)) {
    *(short *)(param_1 + 0x98) = *(short *)(param_1 + 0x98) - param_3;
  }
  return;
}
