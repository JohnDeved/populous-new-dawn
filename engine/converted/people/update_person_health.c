#include "../original.h"

// 004d43a0
/* Start drowning, dying or burning when due; heal every eight turns. */

void update_person_health(T_person *person)

{
  short sVar1;
  uint uVar2;
  char cVar3;

  cVar3 = person_is_drowning(person);
  if (cVar3 != '\0') {
    person->flags2 = person->flags2 & 0xffefffff;
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 2;
    init_object_state((T_object *)person);
  }
  uVar2 = person->flags2;
  if ((uVar2 & 0x80000) == 0) {
    if (((byte)game_state.game_flags & 0x80) == 0) {
      sVar1 = person->life;
      if (sVar1 < 1) {
        person->flags2 = uVar2 & 0xffefffff;
        person->previous_state = person->state;
        empty_unit_function(person);
        person->state = 3;
        init_object_state((T_object *)person);
        return;
      }
      if (((person_types[person->model].flags & 8) != 0) && (((byte)game_state.turn & 7) == 0)) {
        if (sVar1 < person->max_life) {
          person->life = (ushort)person_types[person->model].healing + sVar1;
        }
        else {
          person->damage_attacker = -1;
        }
        if (person->max_life >> 2 < person->life) {
          person->flags3 = person->flags3 & 0xffffefff;
        }
        else {
          person->flags3 = person->flags3 | 0x1000;
        }
      }
      if ((uVar2 & 8) != 0) {
        person->flags2 = uVar2 & 0xfffffff7;
        if ((person->state != 0x1f) && ((uVar2 & 0x100000) == 0)) {
          person->previous_state = person->state;
          empty_unit_function(person);
          person->state = 0x1f;
          init_object_state((T_object *)person);
          return;
        }
      }
    }
    else {
      person->life = person->max_life;
    }
  }
  return;
}
