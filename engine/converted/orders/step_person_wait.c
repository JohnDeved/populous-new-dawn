#include "../original.h"

// 004391a0
/* Stand for the turns in timer, turning at random every 32 turns; true when over */

bool step_person_wait(T_person *person)

{
  short *psVar1;
  uint uVar2;
  uint uVar3;

  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    stop_person_movement(person);
  }
  if ((person->counter & 0x1f) == 0) {
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar3 >> 0xd;
    game_state.random = uVar2 | uVar3 * 0x80000;
    release_route((T_object *)person);
    uVar3 = person->flags2;
    person->flags2 = uVar3 | 0x80;
    person->flags2 = uVar3 | 0x1080;
    person->turn_to_x = (ushort)uVar2 & 0x7ff;
  }
  psVar1 = &person->timer;
  *psVar1 = *psVar1 + -1;
  return *psVar1 == 0;
}
