#include "../original.h"

// 0041aeb0
/* Fill all allowed spells of a tribe; a computer tribe gets maximum mana */

void fill_spells(T_tribe *tribe)

{
  int iVar1;
  int iVar2;
  T_spell_type *psVar3;
  int tribe_num;

  tribe_num = (int)tribe->index;
  if (tribe->player_type != 1) {
    iVar2 = 1;
    psVar3 = spell_table;
    do {
      psVar3 = psVar3 + 1;
      if ((psVar3->kind != 0) &&
         ((game_state.profiles[tribe_num].spells & 1 << ((byte)iVar2 & 0x1f)) != 0)) {
        tribe->spell_progress[iVar2] = 0;
        iVar1 = spell_stock_cap(iVar2);
        set_spell_stock(tribe_num,iVar2,iVar1);
      }
      iVar2 = iVar2 + 1;
    } while (iVar2 < 0x16);
    iVar2 = 0;
    psVar3 = spell_table;
    tribe->spell_progress_total = 0;
    do {
      if ((psVar3->kind != 0) &&
         ((game_state.profiles[tribe_num].spells & 1 << ((byte)iVar2 & 0x1f)) != 0)) {
        tribe->spell_progress_total = tribe->spell_progress_total + tribe->spell_progress[iVar2];
      }
      iVar2 = iVar2 + 1;
      psVar3 = psVar3 + 1;
    } while (iVar2 < 0x16);
    return;
  }
  tribe->mana = max_mana;
  return;
}
