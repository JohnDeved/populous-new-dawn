#include "../original.h"

// 0041d450
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Start the morph from globe back to ground (6 steps or more) */

void begin_globe_return(undefined4 param_1,undefined4 param_2)

{
  if (DAT_005fe420 == 0) {
    _DAT_005fe430 = param_2;
    DAT_005fe410 = DAT_005fe400;
    DAT_005fe420 = 1;
    DAT_005fe424 = 0;
    DAT_005fe404 = 0x100;
    DAT_005fe414 = ((0x100 - DAT_005fe400) * 0x100) / DAT_005fe428;
  }
  return;
}
