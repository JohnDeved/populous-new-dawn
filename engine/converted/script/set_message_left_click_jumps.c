#include "../original.h"

// 0048ec90
/* Set or clear flag 0x2000 of the newest message: left click jumps */

void set_message_left_click_jumps(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x2000;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xffffdfff;
  }
  return;
}
