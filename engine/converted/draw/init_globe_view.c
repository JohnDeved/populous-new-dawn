#include "../original.h"

// 0042cfd0
/* Give a globe view its defaults: map centre, curvature, disc radius and no drag */

void init_globe_view(uint *view)

{
  view[0] = 0;
  PARTF(view[12],0) = 1500.0f;
  PARTF(view[13],0) = 15000.0f;
  view[65] = 19829;  /* sqrt(393216000) */
  view[64] = 193;    /* 7500 / sqrt(1500) */
  view[20] = 0;
  view[21] = 0;
  view[6] = 0x4000;
  view[7] = 0x4000;
  view[19] = 0;
  view[55] = 0;
  view[11] = 8;
  view[66] = 0;
  return;
}
