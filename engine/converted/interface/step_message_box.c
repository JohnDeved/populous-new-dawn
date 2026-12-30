#include "../original.h"

// 004afa70
/* End of the opening or closing animation */

void step_message_box(void)

{
  if (message_box_state == 3) {
    if (DAT_0089d171 < message_box_step) {
      message_box_state = 2;
      message_box_step = DAT_0089d171;
      return;
    }
  }
  else {
    if (message_box_state != 4) {
      return;
    }
    if (message_box_step < 0) {
      message_box_step = 0;
      message_box_state = 0;
    }
  }
  return;
}
