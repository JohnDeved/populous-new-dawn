#include "../original.h"

// 0048ea80
/* Type 1 message with a text */

void show_script_message(undefined4 param_1)

{
  add_message(1);
  if (newest_message != -1) {
    set_message_text(newest_message,param_1);
  }
  return;
}
