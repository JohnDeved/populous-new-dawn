#include "../original.h"

// 004d1450
/* Set the range of each listed spell; 0 without a Shaman or enough mana */

void update_spell_entry_ranges(T_tribe *param_1)

{
  byte bVar1;
  T_person *shaman;
  int iVar2;
  uint extraout_ECX;
  uint uVar3;
  uint extraout_ECX_00;
  int iVar4;
  byte *pbVar5;

  shaman = (T_person *)tribe_get_shaman(param_1);
  if (shaman != (T_person *)0x0) {
    pbVar5 = param_1->spell_entries + 8;
    iVar4 = 8;
    iVar2 = reserved_spell_mana(param_1,shaman);
    uVar3 = extraout_ECX;
    do {
      pbVar5[1] = 0;
      bVar1 = *pbVar5;
      uVar3 = CONCAT31((int3)(uVar3 >> 8),bVar1);
      if ((bVar1 != 0) && (spell_table[bVar1].cost + *(int *)(pbVar5 + -8) + iVar2 <= param_1->mana)
         ) {
        bVar1 = spell_range_cells((T_object *)shaman,uVar3);
        pbVar5[1] = bVar1;
        uVar3 = extraout_ECX_00;
      }
      pbVar5 = pbVar5 + 0xc;
      iVar4 = iVar4 + -1;
    } while (iVar4 != 0);
    return;
  }
  pbVar5 = param_1->spell_entries + 9;
  iVar2 = 8;
  do {
    *pbVar5 = 0;
    pbVar5 = pbVar5 + 0xc;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return;
}
