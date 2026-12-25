#include "../original.h"

// 0042bec0
/* Note if the screen has 640 x 480 pixels or more */

void set_resolution_class(void)

{
  bool high;

  high = (int)(short)screen_width * (int)(short)screen_height >= 640 * 480;
  screen_res_high = high ? 2 : 1;
  _DAT_0089c679 = high;
  _DAT_0089c67d = !high;
  return;
}
