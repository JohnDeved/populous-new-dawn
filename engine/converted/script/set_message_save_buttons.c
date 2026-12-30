#include "../original.h"

// 0048ed10
/* Set or clear flag 0x100000 of the newest message: box has Save and Menu buttons */

void set_message_save_buttons(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x100000;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xffefffff;
  }
  return;
}
