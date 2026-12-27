#include "../original.h"

// 004f4f40
/* Not Invisibility or Shield */

undefined4 is_attack_spell(int param_1)

{
  if (((param_1 != 0) && (param_1 != 6)) && (param_1 != 0x13)) {
    return 1;
  }
  return 0;
}
