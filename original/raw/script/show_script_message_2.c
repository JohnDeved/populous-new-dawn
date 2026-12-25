#include "../original.h"

// 0048eab0
/* Type 2 message with a text */

void show_script_message_2(undefined4 param_1)

{
  add_message(2);
  if (newest_message != -1) {
    set_message_text(newest_message,param_1);
  }
  return;
}
