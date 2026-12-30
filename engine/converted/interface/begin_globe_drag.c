#include "../original.h"

// 0042d1f0
/* Start dragging the globe when the pointer is on it. The original also works out the place on
   the map there, and does not use it */
void __attribute__((thiscall)) begin_globe_drag(T_tex_struct_1 *globe, int x, int y)
{
  double across = (x - (int)globe->width_half) / (double)globe->sqrt;
  double down = (y - (int)globe->height_half) / (double)globe->sqrt;
  if (globe->scale_coords_size || (across * across + down * down) * globe->sqr * 4 > 1) return;
  PART(*globe, 0x3c, 4) = x;
  PART(*globe, 0x40, 4) = y;
  PART(*globe, 0x44, 4) = globe->x;
  PART(*globe, 0x48, 4) = globe->y;
  PART(*globe, 0x4c, 4) = 1;
  PART(*globe, 0x50, 4) = 0;
  PART(*globe, 0x54, 4) = 0;
}
