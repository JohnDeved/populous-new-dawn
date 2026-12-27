#include "../original.h"

// 0048ec50
/* Set or clear flag 0x4000 of the newest message: deleting it reads it */

void set_message_delete_reads(char param_1)

{
  if (newest_message != -1) {
    if (param_1 != '\0') {
      messages[newest_message].flags = messages[newest_message].flags | 0x4000;
      return;
    }
    messages[newest_message].flags = messages[newest_message].flags & 0xffffbfff;
  }
  return;
}
