#include "../original.h"

// 004c2fe0
/* Spell in a panel slot: slot 0 the special spell, then by rising cost */

byte spell_order(byte param_1)

{
  bool bVar1;
  T_spell_type *psVar2;
  int iVar3;
  byte bVar4;
  byte *pbVar5;

  if (spell_order_dirty != 0) {
    spell_order_dirty = 0;
    pbVar5 = spell_panel_order;
    for (iVar3 = 7; iVar3 != 0; iVar3 = iVar3 + -1) {
      pbVar5[0] = 0;
      pbVar5[1] = 0;
      pbVar5[2] = 0;
      pbVar5[3] = 0;
      pbVar5 = pbVar5 + 4;
    }
    pbVar5[0] = 0;
    pbVar5[1] = 0;
    pbVar5[2] = 0;
    if (((byte)game_state.game_flags & 0x20) == 0) {
      iVar3 = 1;
      bVar4 = 1;
      spell_panel_order[0] = (byte)special_spell;
      psVar2 = spell_table + 1;
      do {
        if (psVar2->kind != 0) {
          spell_panel_order[iVar3] = bVar4;
          iVar3 = iVar3 + 1;
        }
        psVar2 = psVar2 + 1;
        bVar4 = bVar4 + 1;
      } while (psVar2 < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
      do {
        iVar3 = 2;
        bVar1 = true;
        do {
          bVar4 = spell_panel_order[iVar3];
          if ((spell_table[bVar4].kind != 0) &&
             (spell_table[bVar4].cost < spell_table[pls_tx_mem[iVar3 + 0x3ffff]].cost)) {
            bVar1 = false;
            spell_panel_order[iVar3] = pls_tx_mem[iVar3 + 0x3ffff];
            pls_tx_mem[iVar3 + 0x3ffff] = bVar4;
          }
          iVar3 = iVar3 + 1;
        } while (iVar3 < 0x16);
      } while (!bVar1);
    }
    else {
      iVar3 = 1;
      do {
        spell_panel_order[iVar3] = (byte)iVar3;
        iVar3 = iVar3 + 1;
      } while (iVar3 < 0x1f);
    }
  }
  return spell_panel_order[param_1];
}
