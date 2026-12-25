#include "../original.h"

// 004e6ac0
/* Move a 3D point a distance along heading and pitch, height at half scale */

void move_by_heading_and_pitch(T_position *position,ushort heading,ushort pitch,int distance)

{
  int iVar1;
  int iVar2;

  if (distance != 0) {
    iVar1 = (uint)(pitch & 0x7ff) * 4;
    position->height =
         position->height + (short)((uint)(*(int *)(maybe_cos + iVar1) * (distance >> 1)) >> 0x10);
    iVar1 = *(int *)(maybe_sin + iVar1) * distance >> 0x10;
    if (iVar1 != 0) {
      iVar2 = (uint)(heading & 0x7ff) * 4;
      position->x = position->x + (short)((uint)(*(int *)(maybe_sin + iVar2) * iVar1) >> 0x10);
      position->y = position->y + (short)((uint)(*(int *)(maybe_cos + iVar2) * iVar1) >> 0x10);
    }
  }
  return;
}
