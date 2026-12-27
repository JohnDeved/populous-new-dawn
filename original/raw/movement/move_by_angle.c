#include "../original.h"

// 004e6a70
/* Move a point by angle and distance */

void move_by_angle(T_position *param_1,ushort angle,short length)

{
  if (length != 0) {
    param_1->x = param_1->x +
                 (short)((uint)(*(int *)(sine_table + (uint)(angle & 0x7ff) * 4) * (int)length) >>
                        0x10);
    param_1->y = param_1->y +
                 (short)((uint)(*(int *)(cosine_table + (uint)(angle & 0x7ff) * 4) * (int)length) >>
                        0x10);
  }
  return;
}
