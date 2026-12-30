#include "../original.h"

// 004afac0
/* Start the opening animation from a rectangle */

void grow_message_box_from(undefined4 *param_1)

{
  DAT_0089bb87 = 1;
  message_box_state = 3;
  DAT_0089bbaf = *param_1;
  DAT_0089bbb3 = param_1[1];
  DAT_0089bbb7 = param_1[2];
  message_box_step = 0;
  DAT_0089bbbb = param_1[3];
  return;
}
