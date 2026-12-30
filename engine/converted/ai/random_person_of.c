#include "../original.h"

// 004f6180
/* Draw a random person of a tribe */

T_person * random_person_of(T_tribe *tribe)

{
  T_person *ppVar1;
  uint uVar2;
  T_person *ppVar3;

  ppVar3 = (T_person *)0x0;
  if (tribe->people_count != 0) {
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
    ppVar1 = tribe->people;
    for (uVar2 = game_state.random % tribe->people_count;
        (ppVar1 != (T_person *)0x0 && (uVar2 != 0xffffffff)); uVar2 = uVar2 - 1) {
      ppVar3 = ppVar1;
      ppVar1 = (T_person *)ppVar1->next_in_list;
    }
  }
  return ppVar3;
}
