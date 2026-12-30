#include "../original.h"

// 00430f30
/* Set a message's life in turns if its kind allows it */

void set_message_lifetime(char param_1,short param_2)

{
  if ((message_kinds[(char)messages[param_1].kind].flags & 0x80) != 0) {
    messages[param_1].life = param_2;
  }
  return;
}
