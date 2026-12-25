#include "../original.h"

// 004ed880
/* Give each object record its number */

void number_objects(void)

{
  int iVar1;
  int iVar2;

  iVar2 = 0;
  iVar1 = 0x8e0428;
  do {
    *(short *)(iVar1 + 0x24) = (short)iVar2;
    iVar1 = iVar1 + 0xb3;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 2000);
  return;
}
