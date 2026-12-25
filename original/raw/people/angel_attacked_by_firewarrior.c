#include "../original.h"

// 004de570
/* Raise the Angel's anger and make the shooter her target */

void angel_attacked_by_firewarrior(T_person *person,T_object *object)

{
  byte bVar1;
  T_object *poVar2;
  T_object *poVar3;

  if (person->tree_delay < 200) {
    person->tree_delay = person->tree_delay + 1;
  }
  if (((object->flags2 & 0x800000) != 0) &&
     (poVar3 = building_at_person(object,'\x04'), poVar3 == (T_object *)0x0)) {
    return;
  }
  if (((((2 < person->life) && ((person->orders[4] & 1) == 0)) &&
       (bVar1 = person->substate, bVar1 != 1)) && ((bVar1 != 7 && (bVar1 != 8)))) &&
     ((bVar1 != 6 || ((person->animation_mode != 1 && (person->animation_mode != 2)))))) {
    poVar3 = (T_object *)0x0;
    if ((person->target != 0) &&
       ((poVar2 = object_by_id[person->target], (poVar2->flags2 & 1) == 0 && (poVar2->class != 0))))
    {
      poVar3 = poVar2;
    }
    if ((poVar3 == (T_object *)0x0) || (poVar3->model != 6)) {
      person->substate = 6;
      person->flags2 = person->flags2 | 0x40000000;
      person->target = object->id;
    }
  }
  return;
}
