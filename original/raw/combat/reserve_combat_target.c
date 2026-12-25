#include "../original.h"

// 0051fe40
/* Count an attacker on a target and mark it reserved when it has enough */

void reserve_combat_target(T_object *object,T_object *object2)

{
  byte bVar1;
  bool bVar2;

  if ((person_types[object2->model].flags & 0x40) == 0) {
    if ((object->flags4 & 0x100000) == 0) {
      bVar1 = object->reaction_timer + 1;
      object->reaction_timer = bVar1;
      object->reaction_duration = 0x30;
      if ((object->class == 1) || (object->class != 2)) {
        bVar2 = bVar1 < 3;
      }
      else {
        bVar2 = bVar1 < unit_type_array_building[object->model].attackers_maximum;
      }
      if (!bVar2) {
        object->flags4 = object->flags4 | 0x100000;
        return;
      }
    }
  }
  else {
    object->reaction_duration = 0x30;
    object->flags4 = object->flags4 | 0x200000;
  }
  return;
}
