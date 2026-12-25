#include "../original.h"

// 0042c170
/* Count the entries of the option table that keys step through during play */

void count_quick_options(void)

{
  uint *flags;

  DAT_00895d9e = 0;
  for (flags = &DAT_005a8ae4; (*flags & 2) == 0; flags = flags + 13) {
    DAT_00895d9e = DAT_00895d9e + 1;
  }
  return;
}
