#include "../original.h"

// 0044a050
/* Open the message box with the text number of a flyby event */

void start_flyby_message_box(int param_1)

{
  show_message_box(0,(int)*(short *)(param_1 + 2));
  return;
}
