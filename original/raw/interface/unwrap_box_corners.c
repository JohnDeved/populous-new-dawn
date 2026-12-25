#include "../original.h"

// 00444430
/* Widen four box corners to 32 bits so that a box across the map edge stays connected */

void unwrap_box_corners(T_line_wide *param_1,T_line_wide_related *param_2)

{
  int *piVar1;
  int iVar2;
  int *piVar3;
  int iVar4;
  undefined2 *puVar5;
  int iVar6;

  iVar2 = 4;
  puVar5 = (undefined2 *)&param_2->field_0x2;
  do {
    *puVar5 = 0;
    puVar5[-1] = 0;
    *(uint *)(puVar5 + 1) = (uint)(ushort)param_1->base_x;
    iVar2 = iVar2 + -1;
    *(uint *)(puVar5 + 3) = (uint)(ushort)param_1->base_y;
    puVar5 = puVar5 + 6;
    param_1 = (T_line_wide *)&param_1->width_p_x;
  } while (iVar2 != 0);
  iVar2 = 0;
  piVar3 = (int *)&param_2->field_0x4;
  do {
    if ((short)piVar3[-1] == 0) {
      iVar6 = 0;
      piVar1 = (int *)&param_2->field_0x4;
      do {
        if ((iVar6 != iVar2) && ((short)piVar1[-1] == 0)) {
          iVar4 = *piVar1 - *piVar3;
          if (iVar4 < 0) {
            iVar4 = -iVar4;
          }
          if (0x8000 < iVar4) {
            iVar4 = iVar2;
            if (*piVar1 < *piVar3) {
              iVar4 = iVar6;
            }
            puVar5 = (undefined2 *)(&param_2->field_0x0 + iVar4 * 0xc);
            *(int *)(puVar5 + 2) = *(int *)(puVar5 + 2) + 0x10000;
            *puVar5 = 1;
          }
        }
        piVar1 = piVar1 + 3;
        iVar6 = iVar6 + 1;
      } while (iVar6 < 4);
    }
    piVar3 = piVar3 + 3;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 4);
  iVar2 = 0;
  piVar3 = (int *)&param_2->field_0x8;
  do {
    if (*(short *)((int)piVar3 + -6) == 0) {
      iVar6 = 0;
      piVar1 = (int *)&param_2->field_0x8;
      do {
        if ((iVar6 != iVar2) && (*(short *)((int)piVar1 + -6) == 0)) {
          iVar4 = *piVar1 - *piVar3;
          if (iVar4 < 0) {
            iVar4 = -iVar4;
          }
          if (0x8000 < iVar4) {
            iVar4 = iVar2;
            if (*piVar1 < *piVar3) {
              iVar4 = iVar6;
            }
            *(int *)(&param_2->field_0x8 + iVar4 * 0xc) =
                 *(int *)(&param_2->field_0x8 + iVar4 * 0xc) + 0x10000;
            *(undefined2 *)(&param_2->field_0x2 + iVar4 * 0xc) = 1;
          }
        }
        piVar1 = piVar1 + 3;
        iVar6 = iVar6 + 1;
      } while (iVar6 < 4);
    }
    piVar3 = piVar3 + 3;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 4);
  return;
}
