#include "../original.h"

// 004e9b70
/* Unsigned shortest angle between two headings */

short angle_distance(short first,short second)

{
  int iVar1;

  iVar1 = (int)first - (int)second;
  if (iVar1 < 0) {
    iVar1 = -iVar1;
  }
  if (0x400 < iVar1) {
    iVar1 = 0x800 - iVar1;
  }
  return iVar1;
}
