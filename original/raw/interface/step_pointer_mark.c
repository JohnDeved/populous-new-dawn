#include "../original.h"

// 004b0080
/* Count down the mark around a clicked target and remove it at zero */

void step_pointer_mark(void)

{
  if ((pointer_mark_timer != 0) &&
     (pointer_mark_timer = pointer_mark_timer - 1, (short)pointer_mark_timer < 1)) {
    pointer_mark_object = 0;
  }
  return;
}
