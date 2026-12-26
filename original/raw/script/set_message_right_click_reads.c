#include "../original.h"

// 0048ebd0
/* Set or clear flag 0x1000 of the newest message: right click reads it */

void set_message_right_click_reads(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x1000;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xffffefff;
  }
  return;
}
