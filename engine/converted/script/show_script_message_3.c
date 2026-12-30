#include "../original.h"

// 0048eae0
/* Type 3 message with a text */

void show_script_message_3(undefined4 param_1)

{
  add_message(3);
  if (newest_message != -1) {
    set_message_text(newest_message,param_1);
  }
  return;
}
