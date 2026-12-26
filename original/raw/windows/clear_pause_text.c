#include "../original.h"

// 0047aaa0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */

void clear_pause_text(void)

{
  status_flags = status_flags & 0xfffd;
  pause_line.text[0] = 0;
  pause_line.kind = 0;
  return;
}
