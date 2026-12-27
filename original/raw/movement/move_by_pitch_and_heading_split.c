#include "../original.h"

// 004e6b40
/* Like move_by_heading_and_pitch, with separate horizontal and vertical distances */

void __cdecl
move_by_pitch_and_heading_split
          (T_position *position,ushort heading,ushort pitch,int horizontal_distance,
          int vertical_distance)

{
  int iVar1;
  int iVar2;

  if ((horizontal_distance != 0) || (vertical_distance != 0)) {
    iVar1 = (uint)(pitch & 0x7ff) * 4;
    position->height =
         position->height +
         (short)((uint)(*(int *)(cosine_table + iVar1) * (vertical_distance >> 1)) >> 0x10);
    iVar1 = *(int *)(sine_table + iVar1) * horizontal_distance >> 0x10;
    if (iVar1 != 0) {
      iVar2 = (uint)(heading & 0x7ff) * 4;
      position->x = position->x + (short)((uint)(*(int *)(sine_table + iVar2) * iVar1) >> 0x10);
      position->y = position->y + (short)((uint)(*(int *)(cosine_table + iVar2) * iVar1) >> 0x10);
    }
  }
  return;
}
