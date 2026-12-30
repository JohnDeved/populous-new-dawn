#include "../original.h"

// 00409200
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Add damage; it is applied at the building's next visit */

void damage_building(T_building *building,short param_2,char param_3)

{
  uint *puVar1;
  ushort local_2;

  if (((PART(level_flags_2,3,1) & 4) == 0) && ((building->flags3 & 0x80) == 0)) {
    building->damage = building->damage + param_2;
    if (param_3 != -1) {
      building->attacker = param_3;
    }
    if ((building->tribe == player_tribe) && (attack_alert == 0)) {
      attack_alert = 1;
      local_2 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8)) & 0xfefe;
      attack_alert_cell = local_2;
      puVar1 = &game_state.tribes[player_tribe].flags;
      *puVar1 = *puVar1 | 0x8000;
    }
  }
  return;
}
