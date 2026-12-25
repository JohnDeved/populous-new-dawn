#include "../original.h"

// 00475530
void clear_hovered_things(void)

{
  hovered_model = 0;
  if ((PART(session_flags,2,1) & 0x40) == 0) {
    hovered_person = 0;
  }
  return;
}
