#include "../original.h"

// 0049bb20
/* x and y offset of one numbered point on a circle divided into equal steps */

void circle_point(int radius,int steps,int index,int *x,int *y)

{
  int iVar1;

  iVar1 = (index << 0xb) / steps;
  *x = *(int *)(maybe_cos + iVar1 * 4) * radius >> 0x10;
  *y = *(int *)(maybe_sin + iVar1 * 4) * radius >> 0x10;
  return;
}
