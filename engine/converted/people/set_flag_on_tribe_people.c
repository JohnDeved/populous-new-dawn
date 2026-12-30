#include "../original.h"

// 004d4840
/* Set flags2 bits on all people of a tribe */

void set_flag_on_tribe_people(char param_1,uint param_2)

{
  T_person *ppVar1;

  for (ppVar1 = game_state.tribes[param_1].people; ppVar1 != (T_person *)0x0;
      ppVar1 = (T_person *)ppVar1->next_in_list) {
    ppVar1->flags2 = ppVar1->flags2 | param_2;
  }
  return;
}
