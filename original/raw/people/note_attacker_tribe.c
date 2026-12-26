#include "../original.h"

// 004da0d0
/* Remember which tribe hurt a person; does no damage */

void note_attacker_tribe(int param_1,char param_2)

{
  if ((*(char *)(param_1 + 0x2f) != -1) && (param_2 != -1)) {
    *(char *)(param_1 + 0xb0) = param_2;
  }
  return;
}
