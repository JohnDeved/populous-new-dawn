#include "../original.h"

// 0051ff40
/* Take one attacker off a target's count and clear its reserved mark */

void release_attack_reservation(int param_1)

{
  *(uint *)(param_1 + 0x10) = *(uint *)(param_1 + 0x10) & 0xffefffff;
  if (*(char *)(param_1 + 0x31) != '\0') {
    *(char *)(param_1 + 0x31) = *(char *)(param_1 + 0x31) + -1;
  }
  return;
}
