#include "../original.h"

// 0041ce00
/* Reset the globe camera and projection and stop any transition or recentring */

void reset_globe(void)

{
  DAT_005fe428 = 6;
  globe_rolls = 0;
  DAT_005fe430 = 0;
  globe_coord_centre_x = 0;
  globe_coord_centre_y = 0;
  globe_recentre_left = 0;
  init_globe_view((uint *)&globe_tex_struct);
  return;
}
