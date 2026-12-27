#include "../original.h"

// 00409140
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Add a quarter of a person's attack value to a building's damage and alert its owner. */

void damage_building_by_person(T_building *building,T_object *object)

{
  uint *puVar1;
  byte bVar2;
  ushort local_2;

  bVar2 = object->tribe;
  if (((PART(level_flags_2,3,1) & 4) == 0) && ((building->flags3 & 0x80) == 0)) {
    building->damage = building->damage + (ushort)(person_types[object->model].building_damage >> 2)
    ;
    if (bVar2 != 0xff) {
      building->attacker = bVar2;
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
