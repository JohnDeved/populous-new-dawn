#include "../original.h"

// 0041fac0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void restart_globe_clock(void)

{
  _DAT_005fe438 = GetTickCount();
  return;
}
