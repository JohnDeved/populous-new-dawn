#include "../original.h"

// 004999d0
/* Whether the Stay Selected option is on, which is when its bit is clear */

bool stay_selected_on(void)

{
  return (level_flags & 0x100000) == 0;
}
