#include "../original.h"

// 0041ef30
/* Move the globe camera by a map offset */

void pan_globe(int x,int y)

{
  struct __attribute__((packed)) { int local_8; int local_4; } frame_8;

  tex_struct_get_x_y((int)&globe_tex_struct,&frame_8.local_4,&frame_8.local_8);
  frame_8.local_4 = frame_8.local_4 + x;
  frame_8.local_8 = frame_8.local_8 + y;
  move_star_layers((int)&globe_tex_struct,frame_8.local_4,frame_8.local_8,0,0,0x800);
  return;
}
