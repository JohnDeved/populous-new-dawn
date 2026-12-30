#include "../original.h"

// 004d4f40
/* Give a person a new random walking speed and the walking animation. */

void start_walking(T_person *person)

{
  short sVar1;
  uint uVar2;
  uint uVar3;

  uVar3 = (int)movement_types[person->physics].speed >> 2;
  if (uVar3 == 0) {
    uVar3 = 1;
  }
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  sVar1 = movement_types[person->physics].speed + (short)(game_state.random % uVar3);
  person->speed = sVar1;
  if ((person->flags3 & 0x80000) != 0) {
    person->speed = sVar1 * 2;
  }
  sVar1 = (-(ushort)(person->cargo == 0) & 0xfffc) + 5;
  if (((person->flags2 & 0x80000) != 0) && (sVar1 = 0xc, (person->flags4 & 0x400) == 0)) {
    sVar1 = 2;
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + sVar1 * 9]);
  return;
}
