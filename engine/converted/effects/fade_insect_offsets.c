#include "../original.h"

// 005112d0
/* Lower an insect's five x and y offsets by 2; negative ones become 0 */

void fade_insect_offsets(T_object *insect)

{
  short sVar1;
  int iVar2;
  short *psVar3;

  iVar2 = 5;
  psVar3 = (short *)&insect->field_0x76;
  do {
    while( true ) {
      if ((*psVar3 != 0) && (sVar1 = *psVar3 + -2, *psVar3 = sVar1, sVar1 < 0)) {
        *psVar3 = 0;
      }
      if ((psVar3[1] != 0) && (sVar1 = psVar3[1] + -2, psVar3[1] = sVar1, sVar1 < 0)) break;
      psVar3 = psVar3 + 2;
      iVar2 = iVar2 + -1;
      if (iVar2 == 0) {
        return;
      }
    }
    psVar3[1] = 0;
    psVar3 = psVar3 + 2;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return;
}
