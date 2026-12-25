#include "../original.h"

// 004d7330
/* State 19: start resting; a Shaman stands still, others go to a circle place. */

void initialize_resting_person(T_person *person)

{
  uint uVar1;
  byte bVar2;
  ushort uVar3;

  if (1 < game_state.turn) {
    person->idle_turns = 0;
  }
  uVar1 = person->flags2;
  person->flags2 = uVar1 | 0x40000000;
  person->substate = 0;
  if ((person_types[person->model].flags & 0x400) == 0) {
    bVar2 = 0;
  }
  else {
    person->speed = 0;
    uVar3 = (person->cargo == 0) - 1 & 4;
    if (((uVar1 & 0x80000) != 0) && (uVar3 = 0xc, (person->flags4 & 0x400) == 0)) {
      uVar3 = 2;
      person->flags2 = uVar1 & 0xffff7fff | 0x40000000;
    }
    set_person_animation(person,person_animation_rows[(short)uVar3 * 9 + (uint)person->model]);
    bVar2 = 8;
  }
  person->substate = bVar2;
  person->flags2 = person->flags2 | 0x40000000;
  *(byte *)&person->assignment = (byte)person->assignment | 1;
  release_route((T_object *)person);
  return;
}
