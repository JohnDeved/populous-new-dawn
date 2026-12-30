#include "../original.h"

// 00405050
/* Ground cell record of a point */

int cell_at_point(undefined2 *param_1)

{
  undefined2 local_2;

  local_2 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8));
  return ((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4 + 0x8a03e4;
}
