#include "../original.h"

// 0041ef80
/* Move the globe star layers to a camera position (calls 0042d060) */

void set_star_camera(short *param_1)

{
  move_star_layers((int)&globe_tex_struct,(int)*param_1,(int)param_1[1],0,0,0x800);
  return;
}
