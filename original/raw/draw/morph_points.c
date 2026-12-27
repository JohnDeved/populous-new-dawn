#include "../original.h"

// 0040cc60
/* Blend the points of two models into a third, `step` of `steps` on the way */
void morph_points(T_objs0_struct *into, T_objs0_struct *from, T_objs0_struct *to, int step, int steps)
{
  for (int i = 0; i < (short)into->pnts_num; i++) {
    T_pnts0_struct *point = into->pnts0_ptr + i, *start = from->pnts0_ptr + i, *end = to->pnts0_ptr + i;
    point->x = start->x + (end->x - start->x) * step / steps;
    point->y = start->y + (end->y - start->y) * step / steps;
    point->z = start->z + (end->z - start->z) * step / steps;
  }
}
