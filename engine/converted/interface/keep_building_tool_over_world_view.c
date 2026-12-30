#include "../original.h"

// 0041fad0
/* Remember or restore the building tool around the world view */

void keep_building_tool_over_world_view(void)

{
  if (draw_mode == 2) {
    if ((PART(globe_tex_struct,268,1) & 1) != 0) {
      pointer_tool = 7;
      return;
    }
  }
  else {
    if (pointer_tool == 7) {
      PART(globe_tex_struct,268,1) = PART(globe_tex_struct,268,1) | 1;
      return;
    }
    PART(globe_tex_struct,268,1) = PART(globe_tex_struct,268,1) & 0xfe;
  }
  return;
}
