#include "../original.h"

// 0048eb90
/* Set or clear flag 0x800 of the newest message: jumping to its place deletes it */

void set_message_jump_deletes(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x800;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xfffff7ff;
  }
  return;
}
