#include "../original.h"

// 00518620
/* Set a new fight's attacker count to 1 */

void init_fight_state(int param_1)

{
  *(undefined1 *)(param_1 + 0x31) = 1;
  return;
}
