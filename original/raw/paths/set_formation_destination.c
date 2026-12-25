#include "../original.h"

// 004e9e50
/* Walk toward a place in a formation without changing goal or waypoint */

void set_formation_destination(int param_1,undefined4 *param_2)

{
  uint uVar1;

  uVar1 = *(uint *)(param_1 + 0xc);
  *(undefined4 *)(param_1 + 0x57) = *param_2;
  *(uint *)(param_1 + 0xc) = uVar1 | 0x1000;
  *(uint *)(param_1 + 0xc) = uVar1 & 0xffffff7f | 0x1000;
  return;
}
