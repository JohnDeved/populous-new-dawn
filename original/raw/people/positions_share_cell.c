#include "../original.h"

// 004d3dd0
/* Test whether two positions lie in the same cell. */

uint positions_share_cell(ushort *point_1,ushort *point_2)

{
  ushort *puVar1;

  if ((((*point_2 ^ *point_1) & 0xfe00) == 0) &&
     (puVar1 = point_2 + 1,
     point_2 = (ushort *)CONCAT22((short)((uint)point_2 >> 0x10),*puVar1 ^ point_1[1]),
     ((*puVar1 ^ point_1[1]) & 0xfe00) == 0)) {
    return CONCAT31((int3)((uint)point_2 >> 8),1);
  }
  return (uint)point_2 & 0xffffff00;
}
