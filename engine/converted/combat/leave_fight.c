#include "../original.h"

// 004a3920
/* Clear the fight and work fields and ask for a return to normal state */

void leave_fight(int param_1)

{
  *(undefined2 *)(param_1 + 0x9d) = 0;
  *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) | 0x10;
  *(undefined2 *)(param_1 + 0x89) = 0;
  return;
}
