#include "../original.h"

// 004d6e40
/* State 16 */

byte step_wild_at_shore(T_person *person)

{
  byte bVar1;
  short sVar2;
  uint uVar3;
  uint uVar4;
  byte bVar5;

  bVar5 = 0;
  sVar2 = person->timer + -1;
  person->timer = sVar2;
  if ((sVar2 < 1) || ((person->flags2 & 0x2004) != 0)) {
    if (((byte)game_state.game_flags & 2) != 0) {
      if (person->model == 7) {
        return 0x27;
      }
      return person_types[person->model].default_state;
    }
    bVar5 = person_types[person->model].default_state;
  }
  else {
    bVar1 = person->substate - 1;
    person->substate = bVar1;
    if (bVar1 == 0) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      person->substate = (char)((ulonglong)game_state.random % 0xc) + 8;
      if (person->sprite == person_animations[6]) {
        sVar2 = 4;
      }
      else {
        sVar2 = 3;
      }
      set_person_animation(person,sVar2);
    }
    if ((person->flags4 & 0x10) == 0) {
      uVar4 = cosmetic_random * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      cosmetic_random = uVar3 | uVar4 * 0x80000;
      if ((uVar3 & 1) != 0) {
        play_sound(person,4,0);
        return 0;
      }
      play_sound(person,0xbf,0);
      return 0;
    }
  }
  return bVar5;
}
