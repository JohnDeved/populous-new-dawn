#include "../original.h"

// 00508ee0
void free_panel_effect(short param_1)

{
  int iVar1;
  int iVar2;
  int *piVar3;
  int *piVar4;

  if (0 < param_1) {
    iVar1 = (int)param_1;
    iVar2 = 1;
    piVar3 = &DAT_0089768d;
    do {
      if (*piVar3 == 0) {
        *piVar3 = (&DAT_00897381)[iVar1 * 3];
        piVar3[1] = (&DAT_00897385)[iVar1 * 3];
        piVar3[2] = *(int *)((uint8_t *)&DAT_00897389 + iVar1 * 0xc);
        (&DAT_00897381)[iVar1 * 3] = 0;
        break;
      }
      iVar2 = iVar2 + 1;
      piVar3 = piVar3 + 3;
    } while (iVar2 < 0x40);
    piVar3 = &DAT_0089768d;
    iVar1 = 0x3f;
    do {
      if (*piVar3 != 0) {
        piVar4 = &DAT_0089768d;
        iVar2 = 0x3f;
        do {
          if ((*piVar4 != 0) && (piVar4[1] == piVar3[2])) {
            *piVar3 = *piVar3 + *piVar4;
            piVar3[2] = piVar3[2] + *piVar4;
            *piVar4 = 0;
          }
          piVar4 = piVar4 + 3;
          iVar2 = iVar2 + -1;
        } while (iVar2 != 0);
      }
      piVar3 = piVar3 + 3;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
  }
  return;
}
