#include "../original.h"

// 0047aaa0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void clear_pause_text(void)

{
  _DAT_008922ee = _DAT_008922ee & 0xfffd;
  _DAT_00892397 = 0;
  _DAT_00892395 = 0;
  return;
}
