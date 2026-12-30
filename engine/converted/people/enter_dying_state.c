#include "../original.h"

// 004d5c70
/* State 3 entry: death sound, life 0, lock the person. Gives a hypnotised person back to the real
   tribe. Deletes a ghost */

void enter_dying_state(T_person *person)

{
  uint uVar1;
  undefined4 uVar2;

  if ((person->flags4 & 0x800) == 0) {
    if ((person->flags4 & 0x4000) != 0) {
      person->tribe = person->real_tribe;
    }
    if (person->model == 7) {
      if (person->tribe == player_tribe) {
        uVar2 = 0xf;
      }
      else {
        uVar2 = 0x88;
      }
    }
    else {
      uVar2 = 0x10;
    }
    play_sound(person,uVar2,0);
    person->speed = 0;
    uVar1 = person->flags2;
    person->life = 0;
    person->target = 0;
    person->flags2 = uVar1 | 0x10000;
    person->flags2 = uVar1 | 0x110000;
    return;
  }
  delete_object(person);
  return;
}
