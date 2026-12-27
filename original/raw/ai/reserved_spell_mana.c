#include "../original.h"

// 004f2f50
/* Mana cost of the remaining spells of the attack a Shaman takes part in */

int reserved_spell_mana(T_tribe *tribe,T_person *shaman)

{
  int iVar1;
  byte bVar2;
  int iVar3;
  int iVar4;

  iVar3 = 0;
  if (shaman->task != 0) {
    iVar1 = shaman->tribe * 0xc65 + 0x89d1ac + (uint)shaman->task * 0x52;
    if (*(char *)(iVar1 + 0x4f) == '\x14') {
      iVar4 = 0;
      do {
        bVar2 = *(byte *)(iVar1 + 0x1f + iVar4);
        if (bVar2 != 0) {
          iVar3 = iVar3 + spell_table[bVar2].cost;
        }
        iVar4 = iVar4 + 1;
      } while (iVar4 < 3);
    }
  }
  return iVar3;
}
