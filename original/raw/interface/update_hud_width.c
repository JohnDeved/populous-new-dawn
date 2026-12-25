#include "../original.h"

// 0044bb80
/* Pixels the control panel takes from the view */

uint32_t update_hud_width(void)

{
  short sVar1;
  int iVar2;
  int *piVar3;

  iVar2 = 1;
  sVar1 = DAT_00684220;
  if (0 < DAT_00684508) {
    piVar3 = &DAT_00684222;
    do {
      if (*piVar3 == DAT_0068c6c5) {
        sVar1 = (&DAT_00684220)[(short)iVar2 * 3];
        break;
      }
      piVar3 = (int *)((int)piVar3 + 6);
      iVar2 = iVar2 + 1;
    } while (iVar2 <= DAT_00684508);
  }
  DAT_0059cd7c = 0x80;
  if (((byte)session_flags & 4) == 0) {
    if (sVar1 * 0x3e != 0) {
      iVar2 = *(int *)((int)(uint8_t *)&DAT_00684274 + sVar1 * 0x3e) * (int)(short)screen_width;
      DAT_0059cd7c = (int)(iVar2 + (iVar2 >> 0x1f & 0xffffU)) >> 0x10;
      return DAT_0059cd7c;
    }
  }
  else {
    DAT_0059cd7c = 0;
  }
  return DAT_0059cd7c;
}
