#include "../original.h"

// 004d5010
/* Random run speed, not changed by Bloodlust */

void start_running(T_person *person)

{
  uint uVar1;
  short sVar2;
  uint uVar3;

  uVar3 = (int)movement_types[person->physics].second_speed >> 2;
  if (uVar3 == 0) {
    uVar3 = 1;
  }
  uVar1 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar1 >> 0xd | uVar1 * 0x80000;
  person->speed = movement_types[person->physics].second_speed + (short)(game_state.random % uVar3);
  sVar2 = (-(ushort)(person->cargo == 0) & 0xfffc) + 5;
  if (((person->flags2 & 0x80000) != 0) && (sVar2 = 0xc, (person->flags4 & 0x400) == 0)) {
    sVar2 = 2;
    person->flags2 = person->flags2 & 0xffff7fff;
  }
  set_person_animation(person,person_animation_rows[(uint)person->model + sVar2 * 9]);
  return;
}
