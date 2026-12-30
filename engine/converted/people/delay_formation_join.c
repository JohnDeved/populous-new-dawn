#include "../original.h"

// 005016f0
/* Wait 8 turns before joining a formation */

void delay_formation_join(int param_1)

{
  *(undefined1 *)(param_1 + 0xab) = 8;
  return;
}
