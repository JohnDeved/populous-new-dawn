#include "../original.h"

// 005034e0
/* Next building a carrier brings wood to; raises its carrier count */

T_object * next_timber_recipient(int param_1)

{
  char cVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  short *psVar5;
  short *psVar6;

  poVar2 = (T_object *)0x0;
  iVar3 = 0;
  psVar5 = (short *)0x0;
  iVar4 = 0xfffffff;
  psVar6 = (short *)(param_1 + 0x68);
  if (0 < *(short *)(param_1 + 0x61)) {
    do {
      cVar1 = *(char *)((int)psVar6 + 3);
      if (cVar1 < (char)psVar6[1]) {
        poVar2 = object_by_id[*psVar6];
        *(char *)((int)psVar6 + 3) = *(char *)((int)psVar6 + 3) + '\x01';
        break;
      }
      if (cVar1 < iVar4) {
        iVar4 = (int)cVar1;
        psVar5 = psVar6;
      }
      iVar3 = iVar3 + 1;
      psVar6 = psVar6 + 2;
    } while (iVar3 < *(short *)(param_1 + 0x61));
  }
  if ((poVar2 == (T_object *)0x0) && (psVar5 != (short *)0x0)) {
    poVar2 = object_by_id[*psVar5];
    *(char *)((int)psVar5 + 3) = *(char *)((int)psVar5 + 3) + '\x01';
  }
  return poVar2;
}
