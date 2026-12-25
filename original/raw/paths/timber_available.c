#include "../original.h"

// 00493560
/* Flag 0x10 (any wood) or 0x20 (wood away from the entrance) of a wood search */

uint timber_available(char param_1,char param_2)

{
  uint in_EAX;
  uint uVar1;

  uVar1 = in_EAX & 0xffffff00;
  if (param_1 != -1) {
    uVar1 = CONCAT31((int3)((uint)(param_1 * 0x18 + 0x93a7a0) >> 8),
                     game_state.timber_searches[param_1].flags);
    if (param_2 != '\0') {
      uVar1 = uVar1 & 0xffffff20;
      return CONCAT31((int3)(uVar1 >> 8),(byte)uVar1 >> 5);
    }
    uVar1 = uVar1 & 0xffffff10;
    uVar1 = CONCAT31((int3)(uVar1 >> 8),(byte)uVar1 >> 4);
  }
  return uVar1;
}
