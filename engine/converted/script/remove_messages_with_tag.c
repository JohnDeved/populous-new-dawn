#include "../original.h"

// 0048ed50
/* Remove every message whose serial number (tag) matches */

void remove_messages_with_tag(short param_1)

{
  T_message *pmVar1;

  for (pmVar1 = oldest_message; pmVar1 != (T_message *)0x0; pmVar1 = pmVar1->older_first_next) {
    if (pmVar1->serial == param_1) {
      remove_message((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d);
    }
  }
  return;
}
