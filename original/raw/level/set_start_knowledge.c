#include "../original.h"

// 0042ca00
/* Copy what Blue knows from the level header, allow building 17, take away spells of kind 0 and 2,
   pick the special spell of a network game, clear the statistics */

void set_start_knowledge(void)

{
  uint uVar1;
  int iVar2;
  byte spell_type;
  int iVar3;
  T_level_header *plVar4;
  T_spell_type *psVar5;
  T_tribe_profile *ptVar6;

  spell_type = 0;
  if (((byte)session_flags & 8) == 0) {
    plVar4 = &level_header;
    ptVar6 = game_state.profiles;
    for (iVar2 = 0xe; iVar2 != 0; iVar2 = iVar2 + -1) {
      ptVar6->spells = (plVar4->profile).spells;
      plVar4 = (T_level_header *)&(plVar4->profile).buildings;
      ptVar6 = (T_tribe_profile *)&ptVar6->buildings;
    }
    if (((byte)session_flags & 8) == 0) goto LAB_0042ca9e;
  }
  if ((DAT_0089bc61 & 0x10) != 0) {
    game_state.random = game_state.random + PART(struct_g2_ARRAY_00894cfe[0],38,4);
    uVar1 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar1 >> 0xd | uVar1 * 0x80000;
    uVar1 = game_state.random % 3;
    if (uVar1 == 0) {
      spell_type = 0x15;
    }
    else if (uVar1 == 1) {
      spell_type = 0x12;
    }
    else if (uVar1 == 2) {
      spell_type = 0x14;
    }
  }
LAB_0042ca9e:
  iVar2 = 0;
  if (game_state.tribe_count != 0) {
    do {
      allow_building(0x11,iVar2);
      if (((byte)session_flags & 8) == 0) {
        iVar3 = 0;
        psVar5 = spell_table;
        do {
          if ((psVar5->kind == 0) || (psVar5->kind == 2)) {
            disable_spell(iVar3,iVar2);
          }
          psVar5 = psVar5 + 1;
          iVar3 = iVar3 + 1;
        } while (psVar5 < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
        set_special_spell(0);
      }
      else {
        iVar3 = 0;
        psVar5 = spell_table;
        do {
          if ((psVar5 != spell_table + 9) && ((psVar5->kind == 0 || (psVar5->kind == 2)))) {
            disable_spell(iVar3,iVar2);
          }
          psVar5 = psVar5 + 1;
          iVar3 = iVar3 + 1;
        } while (psVar5 < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
        if ((DAT_0089bc61 & 2) == 0) {
          if ((DAT_0089bc61 & 8) == 0) {
            if ((DAT_0089bc61 & 4) != 0) {
              spell_type = 0x14;
            }
          }
          else {
            spell_type = 0x12;
          }
        }
        else {
          spell_type = 0x15;
        }
        if (spell_type != 0) {
          game_state.game_flags = game_state.game_flags | 0x100;
          set_special_spell(spell_type);
          enable_spell(spell_type,iVar2);
        }
      }
      clear_tribe_statistics(iVar2);
      iVar2 = iVar2 + 1;
    } while (iVar2 < (int)(uint)game_state.tribe_count);
  }
  if ((PART(load_level_flags,3,1) & 4) == 0) {
    person_types[4].scan_mask = 1;
    return;
  }
  person_types[4].scan_mask = 0;
  return;
}
