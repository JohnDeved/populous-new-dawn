#include "../original.h"

// 0042cbc0
/* Note which spells and buildings the level can still teach */

void collect_level_rewards(char param_1)

{
  byte bVar1;
  bool bVar2;
  bool bVar3;
  T_object *poVar4;
  uint uVar5;
  int iVar6;

  if ((param_1 == '\0') || (param_1 == '\x02')) {
    bVar2 = true;
  }
  else {
    bVar2 = false;
  }
  if ((param_1 == '\0') || (param_1 == '\x01')) {
    bVar3 = true;
  }
  else {
    bVar3 = false;
  }
  if (bVar2) {
    game_state.level_building_rewards = 0;
    PART(game_state,842006,4) = 0;
  }
  poVar4 = objects_active;
  if (bVar3) {
    game_state.level_spell_rewards = 0;
    PART(game_state,842002,4) = 0;
  }
  for (; poVar4 != (T_object *)0x0; poVar4 = poVar4->next) {
    if ((poVar4->class == 6) && (poVar4->model == 2)) {
      bVar1 = poVar4->field_0x74;
      if ((bVar2) && (poVar4->field_0x7c == '\x02')) {
        uVar5 = 1 << (bVar1 & 0x1f);
        game_state.level_building_rewards = game_state.level_building_rewards | uVar5;
        if (poVar4->field_0x80 == '\x01') {
          PART(game_state,842006,4) = PART(game_state,842006,4) | uVar5;
        }
      }
      if ((bVar3) && (poVar4->field_0x7c == '\v')) {
        if (spell_table[bVar1].kind == 2) {
          set_special_spell((uint)bVar1);
        }
        uVar5 = 1 << (bVar1 & 0x1f);
        game_state.level_spell_rewards = game_state.level_spell_rewards | uVar5;
        if (poVar4->field_0x80 == '\x01') {
          PART(game_state,842002,4) = PART(game_state,842002,4) | uVar5;
        }
      }
    }
  }
  iVar6 = 0;
  PART(game_state,858455,1) = 0;
  PART(game_state,858459,1) = 0;
  do {
    uVar5 = 1 << ((byte)iVar6 & 0x1f);
    if ((game_state.level_building_rewards & uVar5) != 0) {
      PART(game_state,858455,1) = PART(game_state,858455,1) + '\x01';
    }
    if ((PART(game_state,842006,4) & uVar5) != 0) {
      PART(game_state,858459,1) = PART(game_state,858459,1) + '\x01';
    }
    iVar6 = iVar6 + 1;
  } while (iVar6 < 0x20);
  iVar6 = 0;
  do {
    uVar5 = 1 << ((byte)iVar6 & 0x1f);
    if ((game_state.level_spell_rewards & uVar5) != 0) {
      PART(game_state,858455,1) = PART(game_state,858455,1) + '\x01';
    }
    if ((PART(game_state,842002,4) & uVar5) != 0) {
      PART(game_state,858459,1) = PART(game_state,858459,1) + '\x01';
    }
    iVar6 = iVar6 + 1;
  } while (iVar6 < 0x20);
  DAT_0089270f = 0;
  return;
}
