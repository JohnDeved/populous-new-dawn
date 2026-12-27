#include "../original.h"

// 0048eb10
/* Set or clear flag 0x200 of the newest message: deleted once read */

void set_message_read_once(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x200;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xfffffdff;
  }
  return;
}
