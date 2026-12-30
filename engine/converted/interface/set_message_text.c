#include "../original.h"

// 00430e40
/* Set the text of a message and mark that it has one */

void set_message_text(char param_1,short param_2)

{
  messages[param_1].flags = messages[param_1].flags | 0x10;
  messages[param_1].text = param_2;
  return;
}
