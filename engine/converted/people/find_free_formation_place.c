#include "../original.h"

// 00502060
/* First free place in a formation */

void find_free_formation_place(int param_1)

{
  short *psVar1;
  int iVar2;

  iVar2 = 0;
  psVar1 = (short *)(param_1 + 0x6a);
  do {
    if (*psVar1 == 0) break;
    psVar1 = psVar1 + 1;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 0xc);
  *(char *)(param_1 + 0x69) = (char)iVar2;
  return;
}
