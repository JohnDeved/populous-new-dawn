#include "../original.h"

// 004f4d40
/* Can afford shore blast */

uint can_afford_shore_blast(T_tribe *tribe,int param_2)

{
  int iVar1;
  byte bVar2;
  int iVar3;
  int iVar4;
  int iVar5;

  iVar5 = 0;
  if ((int)tribe->people_count < 10) {
    iVar5 = 50000;
  }
  iVar3 = 0;
  if ((*(byte *)(param_2 + 0xaf) != 0) &&
     (iVar1 = *(char *)(param_2 + 0x2f) * 0xc65 + 0x89d1ac + (uint)*(byte *)(param_2 + 0xaf) * 0x52,
     *(char *)(iVar1 + 0x4f) == '\x14')) {
    iVar4 = 0;
    do {
      bVar2 = *(byte *)(iVar1 + 0x1f + iVar4);
      if (bVar2 != 0) {
        iVar3 = iVar3 + spell_table[bVar2].cost;
      }
      iVar4 = iVar4 + 1;
    } while (iVar4 < 3);
  }
  return iVar5 + spell_table[2].cost + iVar3 < tribe->mana;
}
