#include "../original.h"

// 0048ec10
/* Set or clear flag 0x100 of the newest message: its jump can be undone */

void set_message_jump_undo(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x100;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xfffffeff;
  }
  return;
}
