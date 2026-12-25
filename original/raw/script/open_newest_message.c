#include "../original.h"

// 0048ecd0
/* Set or clear flag 0x20000 of the newest message: open by itself */

void open_newest_message(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x20000;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xfffdffff;
  }
  return;
}
