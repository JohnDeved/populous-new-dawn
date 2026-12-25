#include "../original.h"

// 004e0760
/* State 40: ends in state 31 when the Angel lets go */

byte step_seized_by_angel(T_person *person)

{
  ushort uVar1;
  uint uVar2;
  undefined4 in_EAX;
  uint extraout_EAX;
  uint extraout_EAX_00;
  T_object *poVar3;
  T_object *poVar4;

  poVar4 = (T_object *)0x0;
  uVar1 = person->target;
  poVar3 = (T_object *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if (((uVar1 != 0) && (poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0)) &&
     (poVar3->class != 0)) {
    poVar4 = poVar3;
  }
  if ((person->substate != 0) || (poVar4 == (T_object *)0x0)) {
    uVar2 = person->flags2;
    person->flags2 = uVar2 & 0xffefffff;
    if ((person->flags4 & 0x800) == 0) {
      person->flags2 = uVar2 & 0xffefbfff;
      person->flags4 = person->flags4 | 0x2000;
      person->previous_state = person->state;
      empty_unit_function(person);
      person->state = 0x1f;
      init_object_state((T_object *)person);
      if (person->model == 7) {
        set_person_animation(person,person_animation_rows[7]);
        return extraout_EAX_00 & 0xffffff00;
      }
      set_person_animation(person,person_animation_rows[person->model + 0x6c]);
      return extraout_EAX & 0xffffff00;
    }
    poVar3 = (T_object *)delete_object(person);
  }
  return (uint)poVar3 & 0xffffff00;
}
