#include "flights.h"

// 00481900
/* Last screen position of a reward, or the middle of the round map. True: it is on the screen. The
   drawing sets both the flag and the place */
int reward_flight_start_point(int16_t *place, T_object *reward)
{
  const T_vconfig_struct *view = &vconfig_struct_0088f004;
  int x = PART(*reward, 0x68, 2), y = PART(*reward, 0x6a, 2);
  x = (int16_t)x, y = (int16_t)y;
  if (reward->render_flags & 1 && x > view->view_x && x < view->view_x + view->view_width && y > view->view_y &&
      y < view->view_y + view->view_height) {
    place[0] = x;
    place[1] = y;
    return 1;
  }
  int left, top, width, height;
  calc_landscape_width_height(&left, &top, &width, &height);
  place[0] = (width + left) >> 1;
  place[1] = (height + top) >> 1;
  return 0;
}
