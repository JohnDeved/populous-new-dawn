#include "../original.h"

// 004a3940
/* Clear the fight and work fields */

void clear_fight_fields(int param_1)

{
  *(undefined2 *)(param_1 + 0x9d) = 0;
  *(undefined2 *)(param_1 + 0x89) = 0;
  return;
}
