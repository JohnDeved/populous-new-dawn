#include "../original.h"

// 00431b90
/* Mark a tab as pressed */

void press_message_tab(char param_1)

{
  messages[param_1].flags = messages[param_1].flags | 2;
  return;
}
