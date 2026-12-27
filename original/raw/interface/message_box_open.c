#include "pointed.h"

// 004ff530
/* Condition: a message box is open or opens */
int message_box_open(void)
{
  return message_box_state == 2 || message_box_state == 3;
}
