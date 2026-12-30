#include "../original.h"

// 00430fc0
void set_message_tribe(char param_1,char param_2)

{
  messages[param_1].tribe = param_2 + 1;
  return;
}
