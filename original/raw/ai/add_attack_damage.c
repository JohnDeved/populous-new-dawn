#include "../original.h"

// 004f2560
/* Add to the damage done by a person's attack */

void add_attack_damage(int param_1,int param_2)

{
  int *piVar1;

  piVar1 = (int *)(*(char *)(param_1 + 0x2f) * 0xc65 + 0x89d1ac +
                  (uint)*(byte *)(param_1 + 0xaf) * 0x52);
  *piVar1 = *piVar1 + param_2;
  return;
}
