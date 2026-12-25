#include "../original.h"

// 00485df0
/* Index of a level number in the campaign table */

uint level_number_to_index(uint param_1)

{
  uint uVar1;
  byte *pbVar2;

  if (level_table[0x308] == param_1) {
    return 99;
  }
  uVar1 = 0;
  pbVar2 = level_table + 0x4c;
  do {
    if (*pbVar2 == param_1) {
      return uVar1;
    }
    pbVar2 = pbVar2 + 0x18;
    uVar1 = uVar1 + 1;
  } while (pbVar2 < level_table + 0x31c);
  if ((0x1b < (int)param_1) && (((int)param_1 < 0x1f || (param_1 == 0x4f)))) {
    return param_1;
  }
  return 0;
}
