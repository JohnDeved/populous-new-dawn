#include "../original.h"

// 004f3190
/* Add the victim's kill value to the computer attack the killer belongs to. Ignores task slot 10 */

void credit_attack_kill(T_building *building,T_object *object)

{
  int *piVar1;
  byte bVar2;

  if ((game_state.tribes[building->tribe].player_type == 1) && (building->class == 1)) {
    bVar2 = building->attacker;
    if ((bVar2 != 0) && (bVar2 < 10)) {
      piVar1 = (int *)((uint)bVar2 * 0x52 + 0x89d1ac + building->tribe * 0xc65);
      *piVar1 = *piVar1 + (uint)person_types[object->model].kill_value;
    }
  }
  return;
}
