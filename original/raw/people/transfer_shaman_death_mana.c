#include "../original.h"

// 004d5fe0
/* A Shaman's death costs her T_tribe mana; the killer's tribe gains mana over time. */

void transfer_shaman_death_mana(T_person *shaman)

{
  sbyte sVar1;
  sbyte sVar2;
  int iVar3;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  undefined3 uVar4;

  sVar1 = shaman->tribe;
  if (game_state.tribes[sVar1].player_type == 2) {
    iVar3 = stored_training_mana(game_state.tribes + sVar1);
    iVar3 = game_state.tribes[sVar1].spell_progress_total + iVar3;
  }
  else {
    iVar3 = game_state.tribes[sVar1].mana;
  }
  add_mana(game_state.tribes + sVar1,
           -((int)(shaman_death_mana_lost * iVar3 + (shaman_death_mana_lost * iVar3 >> 0x1f & 0xffU)
                  ) >> 8));
  if (shaman_death_mana_gain != 0) {
    sVar2 = shaman->damage_attacker;
    if ((sVar2 != -1) && (sVar1 != sVar2)) {
      add_slow_mana(sVar2,(int)(shaman_death_mana_gain * iVar3 +
                               (shaman_death_mana_gain * iVar3 >> 0x1f & 0xffU)) >> 8);
      if ((sVar1 == player_tribe) || (uVar4 = extraout_var, shaman->damage_attacker == player_tribe)
         ) {
        start_death_mana_flight(sVar1,CONCAT31(extraout_var,shaman->damage_attacker));
        uVar4 = extraout_var_00;
      }
      if ((sVar1 != player_tribe) && (player_tribe != shaman->damage_attacker)) {
        start_foreign_mana_flight(sVar1,CONCAT31(uVar4,shaman->damage_attacker));
      }
    }
  }
  return;
}
