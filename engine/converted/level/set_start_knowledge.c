#include "../original.h"

// 0042ca00
/* Copy what Blue knows from the level header, allow building 17, take away spells of kind 0 and 2,
   pick the special spell of a network game, clear the statistics */

void set_start_knowledge(void)

{
  uint draw;
  int left;
  int tribe;
  byte special_spell;
  int spell;
  T_level_header *header_word;
  T_spell_type *type;
  T_tribe_profile *profile_word;

  special_spell = 0;
  if (((byte)session_flags & 8) == 0) {
    header_word = &level_header;
    profile_word = game_state.profiles;
    for (left = 0xe; left != 0; left = left + -1) {
      profile_word->spells = (header_word->profile).spells;
      header_word = (T_level_header *)&(header_word->profile).buildings;
      profile_word = (T_tribe_profile *)&profile_word->buildings;
    }
    if (((byte)session_flags & 8) == 0) goto LAB_0042ca9e;
  }
  if ((DAT_0089bc61 & 0x10) != 0) {
    game_state.random = game_state.random + PART(struct_g2_ARRAY_00894cfe[0],38,4);
    draw = game_state.random * 0x24a1 + 0x24df;
    game_state.random = draw >> 0xd | draw * 0x80000;
    draw = game_state.random % 3;
    if (draw == 0) {
      special_spell = 0x15;
    }
    else if (draw == 1) {
      special_spell = 0x12;
    }
    else if (draw == 2) {
      special_spell = 0x14;
    }
  }
LAB_0042ca9e:
  tribe = 0;
  if (game_state.tribe_count != 0) {
    do {
      allow_building(0x11,tribe);
      if (((byte)session_flags & 8) == 0) {
        spell = 0;
        type = spell_table;
        do {
          if ((type->kind == 0) || (type->kind == 2)) {
            disable_spell(spell,tribe);
          }
          type = type + 1;
          spell = spell + 1;
        } while (type < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
        set_special_spell(0);
      }
      else {
        spell = 0;
        type = spell_table;
        do {
          if ((type != spell_table + 9) && ((type->kind == 0 || (type->kind == 2)))) {
            disable_spell(spell,tribe);
          }
          type = type + 1;
          spell = spell + 1;
        } while (type < (T_spell_type *)((int)&spell_table[0x15].kind + 1));
        if ((DAT_0089bc61 & 2) == 0) {
          if ((DAT_0089bc61 & 8) == 0) {
            if ((DAT_0089bc61 & 4) != 0) {
              special_spell = 0x14;
            }
          }
          else {
            special_spell = 0x12;
          }
        }
        else {
          special_spell = 0x15;
        }
        if (special_spell != 0) {
          game_state.game_flags = game_state.game_flags | 0x100;
          set_special_spell(special_spell);
          enable_spell(special_spell,tribe);
        }
      }
      clear_tribe_statistics(tribe);
      tribe = tribe + 1;
    } while (tribe < (int)(uint)game_state.tribe_count);
  }
  if ((PART(load_level_flags,3,1) & 4) == 0) {
    person_types[4].scan_mask = 1;
    return;
  }
  person_types[4].scan_mask = 0;
  return;
}
