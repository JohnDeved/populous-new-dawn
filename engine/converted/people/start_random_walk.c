#include "../original.h"

// 004d68c0
/* Random heading and a timer of 32 to 95 turns */

void start_random_walk(T_person *person)

{
  uint uVar1;
  uint uVar2;

  uVar1 = game_state.random * 0x24a1 + 0x24df;
  uVar2 = uVar1 >> 0xd;
  game_state.random = uVar2 | uVar1 * 0x80000;
  person->timer = ((ushort)uVar2 & 0x3f) + 0x20;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  release_route((T_object *)person);
  uVar2 = person->flags2;
  person->flags2 = uVar2 | 0x80;
  person->flags2 = uVar2 | 0x1080;
  person->turn_to_x = (ushort)uVar1 & 0x7ff;
  return;
}
