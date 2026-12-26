#include "../original.h"

// 0041b330
/* Room for people on the population meter: huts by size times their capacity, plus the tribe
   allowance, at most 200 */

int population_capacity(int param_1)

{
  int iVar1;

  iVar1 = (int)*(short *)(param_1 + 0xb7f) * (int)(short)unit_type_array_building[1].population +
          (int)*(short *)(param_1 + 0xb81) * (int)(short)unit_type_array_building[2].population +
          (int)*(short *)(param_1 + 0xb83) * (int)(short)unit_type_array_building[3].population +
          *(int *)(param_1 + 0x921);
  if (200 < iVar1) {
    iVar1 = 200;
  }
  return iVar1;
}
