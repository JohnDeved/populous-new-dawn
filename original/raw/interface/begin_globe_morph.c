#include "../original.h"

// 0041d410
/* Start the morph from flat ground to globe */

void begin_globe_morph(void)

{
  DAT_005fe424 = 0;
  DAT_005fe410 = 0x100;
  DAT_005fe400 = 0x100;
  DAT_005fe404 = 0;
  DAT_005fe420 = 1;
  DAT_005fe414 = (int)(-0x10000 / (longlong)DAT_005fe428);
  return;
}
