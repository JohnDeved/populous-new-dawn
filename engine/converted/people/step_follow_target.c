#include "../original.h"

// 004d7ee0
/* State 9, never entered */

byte step_follow_target(T_person *person)

{
  T_object *poVar1;
  bool bVar2;
  uint uVar3;
  uint uVar4;
  byte bVar5;
  T_object *poVar6;

  bVar5 = 0;
  poVar6 = (T_object *)0x0;
  bVar2 = false;
  if (((person->target != 0) && (poVar1 = object_by_id[person->target], (poVar1->flags2 & 1) == 0))
     && (poVar1->class != 0)) {
    poVar6 = poVar1;
  }
  if ((poVar6 == (T_object *)0x0) || (poVar6->field_0xa6 == '\0')) {
    bVar2 = true;
  }
  else {
    if ((person->counter & 0xf) != 0) {
      set_planned_person_destination(person,&poVar6->x);
    }
    if ((((person->counter & 7) != 0) &&
        (uVar3 = (int)(short)poVar6->x - (int)(short)person->x, uVar4 = (int)uVar3 >> 0x1f,
        (int)((uVar3 ^ uVar4) - uVar4) < 0x838)) &&
       (uVar3 = (int)(short)poVar6->y - (int)(short)person->y, uVar4 = (int)uVar3 >> 0x1f,
       (int)((uVar3 ^ uVar4) - uVar4) < 0x838)) {
      bVar5 = 8;
    }
  }
  if (bVar2) {
    person->target = 0;
    if (((byte)game_state.game_flags & 2) != 0) {
      if (person->model == 7) {
        return 0x27;
      }
      return person_types[person->model].default_state;
    }
    bVar5 = person_types[person->model].default_state;
  }
  return bVar5;
}
