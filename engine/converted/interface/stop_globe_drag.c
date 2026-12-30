#include "../original.h"

// 0041fb10
/* End the mouse drag of the global globe */

void stop_globe_drag(void)

{
  release_globe_drag((int)&globe_tex_struct);
  return;
}
